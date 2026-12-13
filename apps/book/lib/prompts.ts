// The editor writes a prompt: a new one in a problem space, or a new version of one, as plain text in the Prompts
// section. Like every file it goes through attach (lib/attach.ts); the rules keep Prompts the editor's own
// (lib/rules/bodies-assets.ts).
import { attach, withdrawAsset } from './attach';
import { type Asset, PROMPTS, folderPath, sectionOf } from './book/asset-types';
import { promptSlug, titleFromText } from './book/prompts';
import { type BookRecord, ids } from './book/types';
import { readCurrent } from './store/records';
import { Refused } from './write';

/** The largest prompt: far more than any model reads at once. */
export const MAX_PROMPT_BYTES = 256 * 1024;

export type PromptWriting = {
  /** To save a new version of a prompt: its id, and the version the editor had open (base). */
  asset?: string; base?: string;
  title?: string; folder?: string; text: string;
};

export async function writePrompt(book: string, given: PromptWriting): Promise<BookRecord> {
  const text = given.text.replace(/\r\n?/g, '\n');
  const bytes = new TextEncoder().encode(text);
  if (!text.trim()) throw new Refused(['The prompt is empty.']);
  if (bytes.length > MAX_PROMPT_BYTES) throw new Refused(['A prompt is at most 256 KB.']);
  const folder = folderPath(given.folder ?? '');
  const title = (given.title?.trim() || titleFromText(text)).slice(0, 200);
  const now = await readCurrent(book);
  if (given.asset) mustBePrompt(now, given.asset);
  // A new prompt's slug is chosen from the book as it stands; the queue still refuses a slug taken in between.
  const slug = given.asset ? undefined : promptSlug(folder, title, (s) => now.some((r) => r.id === ids.asset(s)));
  return attach(book, 'editor', {
    asset: given.asset, base: given.base, title, slug, place: { section: PROMPTS, folder },
    file: { name: `${slug ?? given.asset?.slice('asset:'.length) ?? 'prompt'}.txt`, bytes },
  });
}

/** Only a prompt is saved over or taken out from the desk: never another document made into one. */
function mustBePrompt(now: BookRecord[], id: string) {
  const found = now.find((r) => r.id === id);
  if (found?.kind !== 'asset' || sectionOf(found.body as Asset) !== PROMPTS) throw new Refused(['That is not a prompt in this book.']);
}

/** The editor takes a prompt out of the book, with why in one line. The book keeps it; no list shows it. */
export async function withdrawPrompt(book: string, asset: string, reason: string): Promise<BookRecord> {
  mustBePrompt(await readCurrent(book), asset);
  return withdrawAsset(book, 'editor', asset, reason);
}
