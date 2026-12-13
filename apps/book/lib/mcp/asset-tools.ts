// Slides on a feature and documents in a section (Research, or any the book defines), for agents. An agent writes a
// deck or a note as HTML or markdown and attaches it here; any other file (a PDF, an image, a video) goes through `galley attach`, so its bytes
// never pass through the agent's context.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { attach, withdrawAsset, writeDocument } from '../attach';
import type { Asset } from '../book/asset-types';
import { isText } from '../book/file-types';
import { Refused } from '../write';
import { readRange } from '../store/files';
import { load } from './add';
import { as, book, iconFor, iconInput, run } from './run';

const TEXT_LIMIT = 1024 * 1024;

export function registerAssetTools(server: McpServer) {
  server.registerTool('book_attach', {
    description: 'Attach slides, a diagram or a file as HTML or markdown text (to write a document to read, use book_write). A diagram (diagram: true) is an HTML file you draw yourself, one SVG with a viewBox: read book_guide topic "diagrams" before drawing one. Attach it to a feature (feature: its id), where the team reads and presents it, or to a section (section: its slug, "research" when left out; folder: a path such as "market/competitors", made by naming it; tags; informs: the features it led to). See the sections with book_sections. Slides are an HTML deck (slides: true). A new one needs an icon that fits it (book_find_icon). With asset: its id, attaches a new version, moves it or retags it, and text may be left out. For PDFs, images, video and other files, run `galley attach <file> …` in the repository.',
    inputSchema: {
      book, asset: z.string().optional(), title: z.string().optional(), slug: z.string().optional(), about: z.string().optional(),
      feature: z.string().optional(), section: z.string().optional(), folder: z.string().optional(), tags: z.array(z.string()).optional(), informs: z.array(z.string()).optional(),
      slides: z.boolean().optional(), diagram: z.boolean().optional().describe('An architecture, a flow or a data model you drew in HTML and SVG; shown at the page\'s width, shaped by its viewBox'), icon: iconInput.optional(), name: z.string().optional().describe('The file name, e.g. "pricing-review.html" or "interviews.md"; its extension says what it is'),
      text: z.string().optional().describe('The whole file, at most 1 MB'),
    },
  }, ({ book: n, asset, title, slug, about, feature, section, folder, tags, informs, slides, diagram, icon, name, text }, x) => run(async () => {
    const by = as(x, n);
    const mark = iconFor(!asset, icon, diagram ? 'diagram' : slides ? 'slides' : 'file');
    if ((text === undefined) !== (name === undefined)) throw new Refused(['A file comes with both its name and its text.']);
    if (text !== undefined && Buffer.byteLength(text) > TEXT_LIMIT) throw new Refused(['Text is at most 1 MB here; attach a larger file with `galley attach`.']);
    const place = feature ? { feature } : section !== undefined || folder !== undefined || tags || informs ? { section, folder, tags, informs } : undefined;
    const file = text !== undefined && name !== undefined ? { name, bytes: new TextEncoder().encode(text) } : undefined;
    const record = await attach(n, by, { asset, title, slug, about, slides, diagram, place, icon: mark, file });
    return { attached: record.id, file: record.body.file };
  }));

  server.registerTool('book_write', {
    description: 'Write a document in the book, as HTML or Markdown: research, notes, a study, an essay. It is read as a page of the book, in the book\'s own type, with no why, what or how: those are for features. File it in a section (section: its slug, "research" when left out; folder: a path such as "market/competitors", made by naming it; tags; informs: the features it led to), or put it on a feature (feature). Links to the book (/<book>/f/…) and to the web are kept; scripts, styles and inline SVG are not, and only the house style\'s classes are (book_guide topic \"papers\"); start from book_guide template \"research\" or \"notes\". With document: its id, writes a new version; title, place and icon may be left out. A new document needs an icon that fits it (book_find_icon). The title is taken from the document\'s own <title> or first heading when not given.',
    inputSchema: {
      book, document: z.string().optional(), title: z.string().optional(), about: z.string().optional(),
      format: z.enum(['html', 'markdown']), text: z.string().describe('The whole document, at most 1 MB'),
      feature: z.string().optional(), section: z.string().optional(), folder: z.string().optional(),
      tags: z.array(z.string()).optional(), informs: z.array(z.string()).optional(), icon: iconInput.optional(),
    },
  }, ({ book: n, document, title, about, format, text, feature, section, folder, tags, informs, icon }, x) => run(async () => {
    const by = as(x, n);
    const mark = iconFor(!document, icon, 'document');
    const place = feature ? { feature } : section !== undefined || folder !== undefined || tags || informs ? { section, folder: folder ?? (document ? undefined : ''), tags, informs } : undefined;
    const record = await writeDocument(n, by, { asset: document, title, about, format, text, place, icon: mark });
    return { written: record.id };
  }));

  server.registerTool('book_withdraw_asset', {
    description: 'Take slides or a document out of the book, with why in one line. The book keeps it; no list shows it.',
    inputSchema: { book, asset: z.string(), reason: z.string() },
  }, ({ book: n, asset, reason }, x) => run(async () => ({ withdrawn: (await withdrawAsset(n, as(x, n), asset, reason)).id })));

  server.registerTool('book_read_asset', {
    description: 'Read one asset: where it sits, who wrote this version (by) and, for a text file (HTML, markdown, CSV, JSON, a prompt) of at most 1 MB, its text.',
    inputSchema: { book, asset: z.string() },
  }, ({ book: n, asset }) => run(async () => {
    const found = (await load(n)).get(asset);
    if (found?.kind !== 'asset') throw new Refused([`No asset "${asset}" in this book.`]);
    const body = found.body as Asset;
    const readable = isText(body.file.type) && body.file.size <= TEXT_LIMIT;
    const bytes = readable ? await readRange(n, body.file.hash, body.file.size) : null;
    return { id: asset, by: found.by, ...body, ...(bytes ? { text: bytes.toString('utf8') } : {}) };
  }));
}
