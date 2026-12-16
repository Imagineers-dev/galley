// Exports the product (or study) feature tree: each feature folder holds its README (standing, about, promises,
// dependencies, story, assets), feature-level papers, events, assets, and ordered work folders with their papers,
// decisions, findings, questions, links, parts, and study pointers. Pure: no I/O.
import { assetsOn, informedBy } from './assets';
import { type ExportContext, type ExportFile, emitAsset, emitPapers, frontmatter, safeSegment } from './export-shared';
import { partsOf } from './parts';
import { promisesOf } from './promises';
import { deliversProduct } from './study';
import type { Tick } from './study-types';
import { tickId } from './study-types';
import type { Work } from './types';
import { type FeatureNode, featureTree, notesOf, storyOf, titleOf } from './views';

export type ProductIndexRow = { title: string; path: string; depth: number; standing?: string; works: number };

function formatOrigin(ctx: ExportContext, origin: Record<string, unknown>): string {
  if ('words' in origin) return `Editor (${origin.saidOn}): "${origin.words}"`;
  if ('work' in origin) return `Earlier work: ${titleOf(ctx.now, String(origin.work))} (\`${origin.work}\`)`;
  if ('event' in origin) return `Event: ${titleOf(ctx.now, String(origin.event))} (\`${origin.event}\`)`;
  if ('meeting' in origin) return `Meeting: \`${origin.meeting}\`${origin.at ? ` (at ${origin.at}s)` : ''}`;
  return JSON.stringify(origin);
}

function emitWork(ctx: ExportContext, dir: string, workId: string, out: ExportFile[]): void {
  const rec = ctx.now.get(workId);
  if (!rec) return;
  const w = rec.body as Work;
  const papers = emitPapers(ctx, `${dir}/papers`, workId, w.title, out);
  const notes = notesOf(ctx.now, workId);
  const parts = partsOf(ctx.now, workId);
  const lines = [
    frontmatter({ id: workId, title: w.title, state: w.state, started: w.on, updated: rec.at, serves: w.serves }),
    `# ${w.title}`,
    '',
    w.summary,
    '',
    `- **State:** ${w.state}`,
    `- **Started:** ${w.on}`,
    `- **Origin:** ${formatOrigin(ctx, w.origin as Record<string, unknown>)}`,
    ...(w.verdict ? [`- **Verdict:** ${w.verdict.served}${w.verdict.words ? ` — "${w.verdict.words}"` : ''}`] : []),
    ...(w.haveItWhen ? [`- **Done when:** ${w.haveItWhen}`] : []),
    '',
  ];
  if (papers.length) {
    lines.push('## Papers', ...papers.map((p) => `- [${p}](./${p})`), '');
  }
  if (parts) {
    lines.push(`## Plan Parts (${parts.done}/${parts.parts.length} done${parts.stale ? ' — plan changed since declared' : ''})`);
    for (const p of parts.parts) lines.push(`- [${p.state === 'done' ? 'x' : p.state === 'now' ? '~' : ' '}] **Part ${p.n}: ${p.title}**${p.tried ? ` — ${p.tried}` : p.tryIt ? ` (try: ${p.tryIt})` : ''}`);
    lines.push('');
  }
  if (w.pointers?.length) {
    lines.push('## Study Pointers');
    for (const p of w.pointers) {
      const done = (ctx.now.get(tickId(workId, p.key))?.body as Tick | undefined)?.done === true;
      lines.push(`- [${done ? 'x' : ' '}] **${p.act}**: ${p.title}${p.by ? ` (${p.by})` : ''}${p.minutes ? ` — ${p.minutes} min` : ''}${p.link ? ` — ${p.link}` : ''}${p.why ? ` — ${p.why}` : ''}`);
    }
    lines.push('');
  }
  if (notes.findings.length) {
    lines.push('## Findings', ...notes.findings.map((f) => `- ${f.body.text}`), '');
  }
  if (notes.questions.length) {
    lines.push('## Open Questions', ...notes.questions.map((q) => `- ${q.body.text}`), '');
  }
  if (notes.links.length) {
    lines.push('## Links', ...notes.links.map((l) => `- \`${l.body.kind}\`: ${titleOf(ctx.now, l.body.from)} → ${titleOf(ctx.now, l.body.to)}${l.body.label ? ` (${l.body.label})` : ''}`), '');
  }
  if (notes.decisions.length) {
    lines.push('## Decisions', `See [decisions.md](./decisions.md) (${notes.decisions.length} recorded).`, '');
    const dLines = [frontmatter({ work: workId, title: `${w.title} — Decisions`, count: notes.decisions.length }), `# Decisions: ${w.title}`, ''];
    for (const d of notes.decisions) {
      dLines.push(`## ${d.body.question}`, '', `- **Chosen:** ${d.body.chosen}`, `- **Means for users:** ${d.body.means}`, `- **Shapes:** ${d.body.shapes}`, `- **Made:** ${d.body.madeAt}`, '');
      if (d.body.context) dLines.push(`**Context:** ${d.body.context}`, '');
      dLines.push(`**Why:** ${d.body.why}`, '');
      if (d.body.words) dLines.push(`> Editor (${d.body.words.saidAt}): "${d.body.words.text}"`, '');
      if (d.body.turnedDown.length) dLines.push('**Turned down:**', ...d.body.turnedDown.map((o) => `- **${o.option}**: ${o.whyNot}`), '');
      if (d.body.revisitIf) dLines.push(`**Revisit if:** ${d.body.revisitIf}`, '');
    }
    out.push({ path: `${dir}/decisions.md`, data: dLines.join('\n'), kind: 'decisions', title: `${w.title} — Decisions` });
  }
  out.push({ path: `${dir}/README.md`, data: lines.join('\n'), kind: 'work', title: w.title });
}

export function exportProduct(ctx: ExportContext, out: ExportFile[]): ProductIndexRow[] {
  const index: ProductIndexRow[] = [];
  const rootDir = deliversProduct(ctx.now) ? 'product' : 'topics';

  const walk = (node: FeatureNode, parentDir: string) => {
    const dir = `${parentDir}/${safeSegment(node.body.slug, 'feature', true)}`;
    const story = storyOf(ctx.now, node.id);
    const works = story.filter((s) => s.type === 'work');
    const events = story.filter((s) => s.type === 'event');
    index.push({ title: node.body.title, path: `${dir}/README.md`, depth: node.depth, standing: node.body.standing, works: works.length });

    const papers = emitPapers(ctx, `${dir}/papers`, node.id, node.body.title, out);
    const promises = promisesOf(ctx.now, node.id);
    const assets = assetsOn(ctx.now, node.id);
    const assetLinks = assets.map((a) => ({ title: a.body.title, ...emitAsset(ctx, `${dir}/assets`, a, out) }));
    const informing = informedBy(ctx.now, node.id);

    const lines = [
      frontmatter({ id: node.id, title: node.body.title, standing: node.body.standing, approval: node.body.approval, updated: node.at }),
      `# ${node.body.title}`,
      '',
      node.body.forWriter,
      '',
      ...(node.body.standing ? [`**Standing:** ${node.body.standing}`, ''] : []),
      ...(node.body.about ? ['## About', '', node.body.about.trim(), ''] : []),
      ...(node.body.lanes?.length ? [`**Decision lanes:** ${node.body.lanes.join(', ')}`, ''] : []),
    ];

    if (papers.length) lines.push('## Feature Papers', ...papers.map((p) => `- [${p}](./${p})`), '');

    if (promises && promises.total > 0) {
      lines.push('## Promises');
      for (const g of promises.groups) {
        if (!g.promises.length) continue;
        lines.push(`### ${g.title} (${g.promises.length})`);
        for (const p of g.promises) lines.push(`- ${p.text} *(must hold in: ${p.mustHoldIn}${p.serverReason ? ` — ${p.serverReason}` : ''})*`);
      }
      lines.push('');
    }
    if (promises && (promises.dependsOn.length || promises.usedBy.length)) {
      lines.push('## Feature Dependencies');
      if (promises.dependsOn.length) lines.push(`- **Depends on:** ${promises.dependsOn.map((d) => d.title).join(', ')}`);
      if (promises.usedBy.length) lines.push(`- **Used by:** ${promises.usedBy.map((d) => d.title).join(', ')}`);
      lines.push('');
    }
    if (node.children.length) {
      lines.push('## Sub-features', ...node.children.map((c) => `- [${c.body.title}](./${safeSegment(c.body.slug, 'feature', true)}/README.md)${c.body.standing ? ` — ${c.body.standing}` : ''}`), '');
    }
    if (works.length) {
      lines.push('## Work');
      works.forEach((s, idx) => {
        const wDir = `${String(idx + 1).padStart(2, '0')}-${safeSegment(s.item.body.slug, 'work')}`;
        emitWork(ctx, `${dir}/work/${wDir}`, s.item.id, out);
        lines.push(`- [${s.item.body.title}](./work/${wDir}/README.md) — \`${s.item.body.state}\` (${s.item.body.on}): ${s.item.body.summary}`);
      });
      lines.push('');
    }
    if (events.length) {
      lines.push('## Events', `See [events.md](./events.md) (${events.length} recorded).`, '');
      const eLines = [frontmatter({ feature: node.id, title: `${node.body.title} — Events` }), `# Events: ${node.body.title}`, ''];
      for (const e of events) eLines.push(`## ${e.item.body.on}: ${e.item.body.title}`, '', e.item.body.text, '');
      out.push({ path: `${dir}/events.md`, data: eLines.join('\n'), kind: 'events', title: `${node.body.title} — Events` });
    }
    if (assetLinks.length) {
      lines.push('## Attached Files');
      for (const a of assetLinks) {
        const relRaw = a.rawPath.slice(dir.length + 1);
        const relSum = a.summaryPath ? a.summaryPath.slice(dir.length + 1) : undefined;
        lines.push(relSum ? `- [${a.title}](./${relSum}) (original: [${relRaw}](./${relRaw}))` : `- [${a.title}](./${relRaw})`);
      }
      lines.push('');
    }
    if (informing.length) {
      lines.push('## Informed By', ...informing.map((d) => `- ${d.body.title} (\`${d.body.section ?? 'research'}\`)`), '');
    }

    out.push({ path: `${dir}/README.md`, data: lines.join('\n'), kind: 'feature', title: node.body.title });
    for (const child of node.children) walk(child, dir);
  };

  for (const root of featureTree(ctx.now)) walk(root, rootDir);
  return index;
}
