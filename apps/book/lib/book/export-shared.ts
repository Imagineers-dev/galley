// Shared pure helpers for exporting a book: safe filenames, YAML frontmatter, and emitting assets (raw bytes plus a
// clean Markdown summary beside HTML files so LLMs can read them without tag noise). Pure: no I/O.
import { type Asset, FORM_NAMES, formOf } from './asset-types';
import { htmlToMarkdown } from './export-html';
import { PAPER_SLUGS } from '../routes';
import { PAPER_NAMES, type Paper, paperFormat } from './types';
import { type Current, type Entry, papersOf } from './views';

export type ExportFile = {
  /** Path relative to the archive root (without the leading `<book>/` folder). */
  path: string;
  data: string | Uint8Array;
  kind: string;
  title?: string;
};

export type ExportContext = {
  book: string;
  now: Current;
  files: Map<string, Uint8Array>;
  warnings: string[];
  today: string;
  asOf: string | null;
};

const RESERVED_NAMES = new Set(['readme', 'readme.md', 'events', 'events.md', 'decisions', 'decisions.md', 'papers', 'work', 'assets', 'index', 'index.md']);

/** Turns any slug or filename into a safe single path segment that never collides with structural names. */
export function safeSegment(raw: string, fallback = 'item', guardReserved = false): string {
  const clean = raw
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^[.-]+|[.-]+$/g, '')
    .slice(0, 80) || fallback;
  return guardReserved && RESERVED_NAMES.has(clean) ? `item-${clean}` : clean;
}

/** Keeps an attached file's extension while making its filename safe for any OS and archive. */
export function safeFilename(slug: string, originalName: string): string {
  const dot = originalName.lastIndexOf('.');
  const rawExt = dot > 0 ? originalName.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]+/g, '') : '';
  const stem = safeSegment(slug || originalName.slice(0, dot > 0 ? dot : undefined), 'file', true);
  return rawExt ? `${stem}.${rawExt}` : stem;
}

const yamlValue = (v: string | number | boolean): string =>
  typeof v === 'string' ? JSON.stringify(v) : String(v);

/** Builds clean YAML frontmatter for an exported Markdown file. */
export function frontmatter(meta: Record<string, string | string[] | number | boolean | undefined>): string {
  const lines = ['---'];
  for (const [key, val] of Object.entries(meta)) {
    if (val === undefined || val === '' || (Array.isArray(val) && val.length === 0)) continue;
    if (Array.isArray(val)) lines.push(`${key}: [${val.map((item) => JSON.stringify(item)).join(', ')}]`);
    else lines.push(`${key}: ${yamlValue(val)}`);
  }
  lines.push('---', '');
  return lines.join('\n');
}

/** Emits an asset's raw bytes into `dir`, plus a Markdown summary beside HTML assets. Returns the primary relative path. */
export function emitAsset(ctx: ExportContext, dir: string, asset: Entry<Asset>, out: ExportFile[]): { rawPath: string; summaryPath?: string } {
  const form = formOf(asset.body);
  const filename = safeFilename(asset.body.slug, asset.body.file.name);
  const rawPath = `${dir}/${filename}`;
  const bytes = ctx.files.get(asset.body.file.hash);
  if (bytes === undefined) {
    ctx.warnings.push(`Missing file bytes for asset "${asset.body.title}" (${asset.id}, hash ${asset.body.file.hash.slice(0, 12)}).`);
    out.push({
      path: `${dir}/${safeSegment(asset.body.slug, 'asset', true)}.missing.md`,
      kind: 'asset-missing',
      title: asset.body.title,
      data: `${frontmatter({ id: asset.id, title: asset.body.title, form: FORM_NAMES[form], missing: true })}File bytes were not found in the book store at export time.\n`,
    });
    return { rawPath };
  }

  out.push({ path: rawPath, data: bytes, kind: `asset:${form}`, title: asset.body.title });

  const isHtml = asset.body.file.type.split(';')[0].trim().toLowerCase() === 'text/html';
  if (!isHtml) return { rawPath };

  const summaryName = `${filename.replace(/\.[^.]+$/, '')}.md`;
  const summaryPath = `${dir}/${summaryName}`;
  const html = Buffer.from(bytes).toString('utf8');
  const extracted = htmlToMarkdown(html);
  const note = asset.body.diagram
    ? `> Visual diagram: inspect the original SVG/HTML in [${filename}](./${filename}).`
    : asset.body.slides
      ? `> Slide deck: inspect the original HTML presentation in [${filename}](./${filename}).`
      : `> Original HTML document: [${filename}](./${filename}).`;
  const md = [
    frontmatter({
      id: asset.id,
      title: asset.body.title,
      form: FORM_NAMES[form],
      about: asset.body.about,
      tags: asset.body.tags,
      source_html: filename,
      updated: asset.at,
    }),
    `# ${asset.body.title}`,
    '',
    note,
    '',
    extracted || '_No plain-text paragraphs extracted; open the sibling HTML file directly._',
    '',
  ].join('\n');
  out.push({ path: summaryPath, data: md, kind: 'asset-summary', title: `${asset.body.title} (Markdown summary)` });
  return { rawPath, summaryPath };
}

/** Emits every paper on a feature or piece of work: Markdown directly, or HTML verbatim beside a Markdown summary. */
export function emitPapers(ctx: ExportContext, dir: string, ownerId: string, ownerTitle: string, out: ExportFile[]): string[] {
  const emitted: string[] = [];
  for (const pair of papersOf(ctx.now, ownerId)) {
    const slug = PAPER_SLUGS[pair.kind];
    const emitOne = (paper: Entry<Paper>, reader: 'editor' | 'agents') => {
      const fmt = paperFormat(paper.body);
      const meta = frontmatter({
        id: paper.id,
        owner: ownerId,
        paper: `${PAPER_NAMES[pair.kind].name} (${pair.kind})`,
        reader,
        format: fmt,
        status: reader === 'editor' ? pair.state.status : 'agents-version',
        approval_words: reader === 'editor' ? pair.state.words : undefined,
        updated: paper.at,
      });
      const mdName = `${slug}.${reader}.md`;
      if (fmt === 'html') {
        const htmlName = `${slug}.${reader}.html`;
        out.push({ path: `${dir}/${htmlName}`, data: paper.body.text, kind: 'paper-html', title: `${ownerTitle} — ${PAPER_NAMES[pair.kind].name} (${reader} HTML)` });
        const summary = htmlToMarkdown(paper.body.text);
        const body = `${meta}# ${ownerTitle}: ${PAPER_NAMES[pair.kind].name} (${reader})\n\n> Original HTML paper: [${htmlName}](./${htmlName}).\n\n${summary || '_No plain-text paragraphs extracted; open the sibling HTML file._'}\n`;
        out.push({ path: `${dir}/${mdName}`, data: body, kind: 'paper-summary', title: `${ownerTitle} — ${PAPER_NAMES[pair.kind].name} (${reader})` });
      } else {
        out.push({ path: `${dir}/${mdName}`, data: `${meta}${paper.body.text.trimEnd()}\n`, kind: 'paper-md', title: `${ownerTitle} — ${PAPER_NAMES[pair.kind].name} (${reader})` });
      }
      emitted.push(`papers/${mdName}`);
    };
    if (pair.editor) emitOne(pair.editor, 'editor');
    if (pair.agents) emitOne(pair.agents, 'agents');
  }
  return emitted;
}
