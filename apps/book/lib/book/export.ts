// Pure book exporter: turns a Galley book's active state and asset bytes into a portable, agent-friendly folder tree
// with AGENTS.md, CLAUDE.md, INDEX.md, and book.json at the root. Zero I/O — callers pack the files into a ZIP.
import { exportOversight } from './export-oversight';
import { exportProduct } from './export-product';
import { exportSections } from './export-sections';
import { type ExportContext, type ExportFile, safeSegment } from './export-shared';
import { deliversProduct } from './study';
import type { Project } from './types';
import { type Current } from './views';
import { wordsOf } from './vocabulary';
import { type ZipEntry, createZip } from './zip';

export type BookExportManifest = {
  format: 'galley-agent-export/v1';
  book: string;
  title: string;
  kind: 'product' | 'study';
  exportedAt: string;
  asOf: string | null;
  counts: { features: number; works: number; sections: number; files: number };
  warnings: string[];
  files: { path: string; kind: string; title?: string }[];
};

export type BookExportResult = {
  root: string;
  filename: string;
  agentsMd: string;
  manifest: BookExportManifest;
  entries: ZipEntry[];
};

export function buildBookExport(options: {
  book: string;
  now: Current;
  files: Map<string, Uint8Array>;
  today: string;
  exportedAt?: string;
  asOf?: string | null;
}): BookExportResult {
  const project = options.now.get('project')?.body as Project | undefined;
  const title = project?.title || options.book;
  const isProduct = deliversProduct(options.now);
  const words = wordsOf(options.now);
  const exportedAt = options.exportedAt ?? new Date().toISOString();
  const asOf = options.asOf ?? null;
  const ctx: ExportContext = { book: options.book, now: options.now, files: options.files, warnings: [], today: options.today, asOf };

  const out: ExportFile[] = [];
  const productIndex = exportProduct(ctx, out);
  const sectionIndex = exportSections(ctx, out);
  const oversightIndex = exportOversight(ctx, out);

  const rootDir = isProduct ? 'product' : 'topics';
  const totalWorks = productIndex.reduce((sum, f) => sum + f.works, 0);
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const itemNoun = isProduct ? { one: 'feature', many: 'features', workOne: 'work item', workMany: 'work items' } : { one: 'topic', many: 'topics', workOne: 'step', workMany: 'steps' };

  const agentsLines = [
    `# ${title} — Agent Context Export`,
    '',
    project?.forWriter || `Exported context for the "${options.book}" book from Galley.`,
    '',
    `- **Book:** \`${options.book}\` (${isProduct ? 'product book' : 'study book'})`,
    `- **Exported:** ${exportedAt}${asOf ? ` (as of ${asOf})` : ''}`,
    `- **Scope:** ${plural(productIndex.length, itemNoun.one, itemNoun.many)}, ${plural(totalWorks, itemNoun.workOne, itemNoun.workMany)}, ${plural(sectionIndex.length, 'section', 'sections')}`,
    '',
    '## How to Consume This Book',
    '',
    'This folder is a self-contained, offline snapshot of a Galley book, normalized for AI agents and LLMs.',
    '',
    '1. **Start with [INDEX.md](./INDEX.md)** to see the complete map of features, work items, sections, and files.',
    ...(isProduct ? ['2. **Read `oversight/lessons.md` and `oversight/permissions.md`** (if present) before proposing changes — lessons are hard-won rules, and permissions state what requires human approval.'] : []),
    `${isProduct ? '3' : '2'}. **Open the relevant folder under \`${rootDir}/\`** to read its \`README.md\` (intent, promises, dependencies, and story) and its \`work/\` items, \`decisions.md\`, and \`papers/\`.`,
    `${isProduct ? '4' : '3'}. **Check \`sections/\`** for research, prompts, meeting transcripts, and supporting documents.`,
    '',
    '## Directory Structure',
    '',
    '- `AGENTS.md` (this file) & `CLAUDE.md` — entry guide for agents.',
    '- `INDEX.md` — complete sitemap of every feature, section, and oversight file.',
    '- `book.json` — machine-readable manifest with counts, file list, and any export warnings.',
    ...(productIndex.length ? [`- \`${rootDir}/\` — nested ${itemNoun.one} tree, each with \`README.md\`, \`papers/\`, \`work/\`, \`events.md\`, and \`assets/\`.`] : []),
    ...(sectionIndex.length ? [`- \`sections/\` — ${sectionIndex.map((s) => `\`${s.slug}/\``).join(', ')}.`] : []),
    ...(oversightIndex.some((o) => o.path.startsWith('oversight/')) ? ['- `oversight/` — lessons, permissions, risks, goals, live releases, and items waiting on the editor.'] : []),
    ...(oversightIndex.some((o) => o.path.startsWith('diary/')) ? ['- `diary/diary.md` — reverse-chronological log of progress and key events.'] : []),
    '',
    '## Reading Papers and HTML Files',
    '',
    '- Each feature or work item can carry up to three papers: **Why** (`why`), **What you\'ll get** (`what-you-get`), and **How it gets built** (`how-it-gets-built`).',
    '- Papers may have an **editor** version (`*.editor.md`, written for humans, carrying the `status` field: `approved`, `waiting`, or `changes`) and an **agents** version (`*.agents.md`, technical translation).',
    '- **HTML papers and documents** are preserved verbatim as `.html` files alongside a clean `.md` summary of the same name. Read the `.md` file first for token efficiency; open the sibling `.html` when exact layout, diagrams, or slides matter.',
    '- Non-text attachments (PDFs, images, slides, media) are included in their original format.',
    '',
    '## Boundaries',
    '',
    '- This is a **read-only snapshot** exported from Galley. Withdrawn items and low-level CI/test-run/commit logs are omitted.',
    '- All links inside Markdown files are relative and work offline on any machine.',
    '',
  ];
  const agentsMd = agentsLines.join('\n');

  const indexLines = [
    `# ${title} — Complete Index`,
    '',
    `Exported ${exportedAt}${asOf ? ` (as of ${asOf})` : ''}. See [AGENTS.md](./AGENTS.md) for how to consume this bundle.`,
    '',
  ];
  if (productIndex.length) {
    indexLines.push(`## ${words.features}`, '');
    for (const f of productIndex) {
      indexLines.push(`${'  '.repeat(f.depth)}- [${f.title}](./${f.path})${f.standing ? ` — ${f.standing}` : ''}${f.works ? ` (${f.works} work)` : ''}`);
    }
    indexLines.push('');
  }
  if (sectionIndex.length) {
    indexLines.push('## Sections', '');
    for (const s of sectionIndex) indexLines.push(`- [${s.title}](./${s.path}) (${s.count} items)`);
    indexLines.push('');
  }
  if (oversightIndex.length) {
    indexLines.push('## Oversight & Diary', '');
    for (const o of oversightIndex) indexLines.push(`- [${o.title}](./${o.path}) — ${o.summary}`);
    indexLines.push('');
  }
  const indexMd = indexLines.join('\n');

  const root = safeSegment(options.book, 'book');
  const allFiles: ExportFile[] = [
    { path: 'AGENTS.md', data: agentsMd, kind: 'guide', title: 'Agent Guide' },
    { path: 'CLAUDE.md', data: '@AGENTS.md\n', kind: 'guide', title: 'Claude Guide Pointer' },
    { path: 'INDEX.md', data: indexMd, kind: 'index', title: 'Complete Index' },
    ...out,
  ];
  const manifest: BookExportManifest = {
    format: 'galley-agent-export/v1',
    book: options.book,
    title,
    kind: isProduct ? 'product' : 'study',
    exportedAt,
    asOf,
    counts: { features: productIndex.length, works: totalWorks, sections: sectionIndex.length, files: allFiles.length + 1 },
    warnings: ctx.warnings,
    files: allFiles.map((f) => ({ path: f.path, kind: f.kind, ...(f.title ? { title: f.title } : {}) })),
  };
  allFiles.push({ path: 'book.json', data: `${JSON.stringify(manifest, null, 2)}\n`, kind: 'manifest', title: 'Export Manifest' });

  const datePart = asOf ?? options.today;
  const filename = `${root}-export-${datePart}.zip`;
  const entries: ZipEntry[] = allFiles.map((f) => ({ path: `${root}/${f.path}`, data: f.data }));
  return { root, filename, agentsMd, manifest, entries };
}

/** Convenience helper that builds and packs a book export into ZIP bytes. */
export function buildBookExportZip(options: Parameters<typeof buildBookExport>[0]) {
  const built = buildBookExport(options);
  return { ...built, bytes: createZip(built.entries, new Date(built.manifest.exportedAt)) };
}
