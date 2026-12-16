// Exports the book's sections beside the product: Research, Prompts, Meetings, and any custom section. Preserves
// folders, tags, raw files, HTML summaries, and meeting notes + chapter links to transcripts. Pure: no I/O.
import { FORM_NAMES, formOf } from './asset-types';
import { documentsIn, folderTree, tagCounts, type Folder } from './assets';
import { type ExportContext, type ExportFile, emitAsset, frontmatter, safeSegment } from './export-shared';
import { MEETINGS, type Meeting } from './meeting-types';
import { sectionsOf } from './sections';
import { entries, titleOf } from './views';

export type SectionIndexRow = { title: string; slug: string; path: string; count: number };

const renderFolders = (folders: Folder[], depth = 0): string[] =>
  folders.flatMap((f) => [`${'  '.repeat(depth)}- \`${f.path}/\` (${f.count})`, ...renderFolders(f.children, depth + 1)]);

const formatSeconds = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

export function exportSections(ctx: ExportContext, out: ExportFile[]): SectionIndexRow[] {
  const index: SectionIndexRow[] = [];
  const meetings = entries<Meeting>(ctx.now, 'meeting').filter((m) => !m.body.withdrawn).sort((a, b) => b.body.startedAt.localeCompare(a.body.startedAt));

  for (const section of sectionsOf(ctx.now)) {
    const docs = documentsIn(ctx.now, section.slug);
    if (!docs.length && !(section.slug === MEETINGS && meetings.length)) continue;

    const secDir = `sections/${safeSegment(section.slug, 'section')}`;
    const docPaths = new Map<string, { rawPath: string; summaryPath?: string }>();

    for (const doc of docs) {
      const folder = (doc.body.folder ?? '').split('/').filter(Boolean).map((p) => safeSegment(p, 'folder')).join('/');
      const targetDir = folder ? `${secDir}/${folder}` : secDir;
      docPaths.set(doc.id, emitAsset(ctx, targetDir, doc, out));
    }

    const lines = [
      frontmatter({ section: section.slug, title: section.title, documents: docs.length, ...(section.slug === MEETINGS ? { meetings: meetings.length } : {}) }),
      `# ${section.title}`,
      '',
      ...(section.about ? [section.about, ''] : []),
    ];

    const folders = folderTree(docs);
    if (folders.length) lines.push('## Folders', ...renderFolders(folders), '');

    const tags = tagCounts(docs);
    if (tags.length) lines.push('## Tags', tags.map((t) => `\`${t.tag}\` (${t.count})`).join(', '), '');

    if (section.slug === MEETINGS && meetings.length) {
      lines.push('## Meetings', '');
      for (const m of meetings) {
        const mSlug = safeSegment(`${m.body.startedAt.slice(0, 10)}-${m.body.title}`, 'meeting', true);
        const mFile = `${mSlug}.md`;
        const transcript = docPaths.get(m.body.transcript);
        const relTranscript = transcript ? (transcript.summaryPath ?? transcript.rawPath).slice(secDir.length + 1) : undefined;
        lines.push(`- **${m.body.startedAt.slice(0, 10)}** — [${m.body.title}](./${mFile})${m.body.people?.length ? ` (${m.body.people.join(', ')})` : ''}${m.body.summary ? `: ${m.body.summary}` : ''}`);
        const mLines = [
          frontmatter({ id: m.id, title: m.body.title, startedAt: m.body.startedAt, endedAt: m.body.endedAt, people: m.body.people, source: m.body.source }),
          `# ${m.body.title}`,
          '',
          `- **When:** ${m.body.startedAt} to ${m.body.endedAt}`,
          ...(m.body.people?.length ? [`- **People:** ${m.body.people.join(', ')}`] : []),
          ...(relTranscript ? [`- **Transcript:** [${relTranscript}](./${relTranscript})`] : []),
          '',
          ...(m.body.summary ? ['## Summary', '', m.body.summary, ''] : []),
          ...(m.body.chapters.length ? ['## Chapters', ...m.body.chapters.map((c) => `- \`${formatSeconds(c.at)}\` ${c.title}`), ''] : []),
        ];
        out.push({ path: `${secDir}/${mFile}`, data: mLines.join('\n'), kind: 'meeting', title: m.body.title });
      }
      lines.push('');
    }

    if (docs.length) {
      lines.push('## Documents', '', '| Title | Type | Path | Tags | Informs |', '| --- | --- | --- | --- | --- |');
      for (const doc of docs) {
        const emitted = docPaths.get(doc.id);
        const primary = emitted ? (emitted.summaryPath ?? emitted.rawPath).slice(secDir.length + 1) : '';
        const extra = emitted?.summaryPath ? ` (raw: [${emitted.rawPath.slice(secDir.length + 1)}](./${emitted.rawPath.slice(secDir.length + 1)}))` : '';
        const informs = (doc.body.informs ?? []).map((id) => titleOf(ctx.now, id)).join(', ');
        lines.push(`| ${doc.body.title.replace(/\|/g, '\\|')} | ${FORM_NAMES[formOf(doc.body)]} | [${primary}](./${primary})${extra} | ${(doc.body.tags ?? []).join(', ')} | ${informs} |`);
      }
      lines.push('');
    }

    const readme = `${secDir}/README.md`;
    out.push({ path: readme, data: lines.join('\n'), kind: 'section', title: section.title });
    index.push({ title: section.title, slug: section.slug, path: readme, count: docs.length + (section.slug === MEETINGS ? meetings.length : 0) });
  }

  return index;
}
