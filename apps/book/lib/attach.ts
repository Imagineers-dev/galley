// Attaching a file to the book, the one way for agents' tools, repositories and the editor alike: the book decides
// the file's type and hash from its bytes, keeps the bytes, then writes the asset record through the book's queue.
// The bytes are kept first, outside the queue, so a large file never holds up other writes to the book; bytes whose
// record is refused stay unreferenced and harmless (the same bytes are one file).
import { type Asset, MAX_FILE_BYTES, RESEARCH, WRITTEN_TYPES, folderPath, sectionOf, tagOf } from './book/asset-types';
import { aspectOf } from './book/diagram';
import { htmlTitle } from './book/html';
import type { Icon } from './book/icons';
import { typeOf } from './book/file-types';
import { type BookRecord, ids, slugify } from './book/types';
import { putFile, readRange } from './store/files';
import { readCurrent } from './store/records';
import { Refused, writeFrom } from './write';

/** A change made from a version the book has since moved on from: refused, so the newer one is never saved over. */
export class Moved extends Refused {
  constructor() {
    super(['This changed in the book after you opened it, so it was not saved over the newer version.']);
  }
}

/** Where an asset sits: on a feature, or in a section's folder with its tags and the features it informs. */
export type Placing = { feature?: string; section?: string; folder?: string; tags?: string[]; informs?: string[] };

export type Attaching = {
  /** To change an asset already in the book: its id. Without it, a new asset is added. */
  asset?: string;
  /** The version of that asset the writer read (its time): a change made from an older one is refused. */
  base?: string;
  title?: string;
  slug?: string;
  about?: string;
  slides?: boolean;
  /** Written in the book, to read as a page (HTML or Markdown), rather than attached as a file. */
  written?: boolean;
  /** An HTML file drawn as a diagram, shown in a frame of its own shape; choosing it stops slides, and slides stop it. */
  diagram?: boolean;
  place?: Placing;
  /** How the sidebar and its page mark it; a new version without one keeps the icon it had. */
  icon?: Icon;
  file?: { name: string; bytes: Uint8Array };
};

/** True when the asset will sit in a section: it is moved into one, or it is in one and not moved onto a feature. */
const inSection = (old: Partial<Asset>, place: Placing | undefined) =>
  place?.section !== undefined || place?.folder !== undefined || (!place?.feature && sectionOf(old) !== undefined);

const placed = (old: Partial<Asset>, place: Placing | undefined): Partial<Asset> => {
  if (!place) return {};
  if (place.feature) return { feature: place.feature, section: undefined, folder: undefined, tags: undefined, informs: undefined };
  const moving = place.section !== undefined || place.folder !== undefined;
  return {
    ...(moving ? { feature: undefined, section: place.section ?? sectionOf(old) ?? RESEARCH, folder: folderPath(place.folder ?? old.folder ?? '') } : {}),
    ...(place.tags ? { tags: [...new Set(place.tags.map(tagOf).filter(Boolean))] } : {}),
    ...(place.informs ? { informs: place.informs } : {}),
  };
};

const defined = (body: Record<string, unknown>) => Object.fromEntries(Object.entries(body).filter(([, v]) => v !== undefined));

/** The shape of the drawing already in the book, when an HTML file there is made a diagram without a new file. */
async function kept(book: string, a: Attaching): Promise<number | undefined> {
  if (!a.diagram || a.file || !a.asset) return undefined;
  const was = (await readCurrent(book)).find((r) => r.id === a.asset)?.body as Partial<Asset> | undefined;
  if (was?.file?.type !== 'text/html' || was.aspect !== undefined) return undefined;
  const bytes = await readRange(book, was.file.hash, was.file.size);
  return bytes ? aspectOf(bytes.toString('utf8')) : undefined;
}

export async function attach(book: string, by: string, a: Attaching): Promise<BookRecord> {
  let file: Asset['file'] | undefined;
  if (a.file) {
    const { name, bytes } = a.file;
    if (!bytes.length) throw new Refused(['The file is empty.']);
    if (bytes.length > MAX_FILE_BYTES) throw new Refused(['A file is at most 20 MB.']);
    file = { name, type: typeOf(name, bytes), size: bytes.length, hash: await putFile(book, bytes) };
  }
  const drawn = file?.type === 'text/html' && a.file ? aspectOf(new TextDecoder().decode(a.file.bytes)) : await kept(book, a);
  return writeFrom(book, (now) => {
    const old = a.asset ? now.get(a.asset) : undefined;
    if (a.asset && old?.kind !== 'asset') throw new Refused([`No asset "${a.asset}" in this book.`]);
    const was = (old?.body ?? {}) as Partial<Asset>;
    if (was.withdrawn) throw new Refused(['This asset was withdrawn; attach the file again under a new slug.']);
    if (a.base && old && old.at !== a.base) throw new Moved();
    if ((a.place?.tags || a.place?.informs) && !inSection(was, a.place)) throw new Refused(['Tags and informs are for documents filed in a section.']);
    const title = a.title ?? was.title;
    if (!title) throw new Refused(['An asset has a title.']);
    const slug = was.slug ?? a.slug ?? slugify(title);
    if (!old && now.get(ids.asset(slug))) throw new Refused([`"${ids.asset(slug)}" is already in this book. To change it, name it as the asset.`]);
    const kept = file ?? was.file;
    if (!kept) throw new Refused(['Attach a file.']);
    // A new file that is not HTML cannot be slides, so it stops being slides; otherwise the choice holds until changed.
    // Slides and a diagram are both HTML shown in a frame: choosing one stops the other.
    const html = kept.type === 'text/html';
    const slides = a.slides === true ? true : !html ? undefined : a.slides === undefined ? (a.diagram ? undefined : was.slides) : undefined;
    const diagram = a.diagram === true ? true : !html ? undefined : a.diagram === undefined ? (a.slides ? undefined : was.diagram) : undefined;
    const aspect = diagram ? (drawn ?? (a.file ? undefined : was.aspect)) : undefined;
    // Written holds while the file stays HTML or Markdown; a new file of another kind is attached, not written.
    const written = !WRITTEN_TYPES.includes(kept.type) ? undefined : a.written === undefined ? was.written : a.written || undefined;
    const body = defined({ ...was, title, slug, ...(a.about !== undefined ? { about: a.about || undefined } : {}), slides, written, diagram, aspect, ...placed(was, a.place), ...(a.icon ? { icon: a.icon } : {}), file: kept });
    return { id: ids.asset(slug), kind: 'asset', by, replaces: null, body };
  });
}

/** Takes an asset out of the book, with why. It stays in the store; every list reads on without it. */
export const withdrawAsset = (book: string, by: string, asset: string, reason: string) =>
  writeFrom(book, (now) => {
    const old = now.get(asset);
    if (old?.kind !== 'asset') throw new Refused([`No asset "${asset}" in this book.`]);
    if (old.body.withdrawn) throw new Refused(['This asset is already withdrawn.']);
    return { id: asset, kind: 'asset', by, replaces: null, body: { ...old.body, withdrawn: { reason } } };
  });

/** What a person or an agent writes: a document in HTML or Markdown, read as a page of the book. */
export type Writing = Omit<Attaching, 'file' | 'slides' | 'written' | 'diagram'> & { format: 'html' | 'markdown'; text: string };

/** The largest document written in the book (its text): a page, not an archive. */
export const MAX_WRITTEN_BYTES = 1024 * 1024;

/** The title a document gives itself: an HTML document's <title> or first heading, a Markdown one's first # heading. */
export const titleOfText = (format: Writing['format'], text: string) =>
  format === 'html' ? htmlTitle(text) : /^#\s+(.+)$/m.exec(text)?.[1].trim() || undefined;

/** Writes a new document, or a new version of one (asset), in the same way every writer does. A new one with no place
 * given is filed at the top of Research. */
export async function writeDocument(book: string, by: string, given: Writing): Promise<BookRecord> {
  // One kind of line break, whoever wrote it (a browser's form sends \r\n).
  const w = { ...given, text: given.text.replace(/\r\n?/g, '\n') };
  const bytes = new TextEncoder().encode(w.text);
  if (!w.text.trim()) throw new Refused(['The document is empty.']);
  if (bytes.length > MAX_WRITTEN_BYTES) throw new Refused(['A written document is at most 1 MB; attach a larger file instead.']);
  const title = w.title ?? (w.asset ? undefined : titleOfText(w.format, w.text));
  const name = `${slugify(w.title ?? title ?? 'document') || 'document'}.${w.format === 'html' ? 'html' : 'md'}`;
  // A new document with no place given goes to the top of Research: writing never waits on filing.
  const place = w.place ?? (w.asset ? undefined : { folder: '' });
  return attach(book, by, { ...w, title, place, written: true, file: { name, bytes } });
}
