// Exports operational oversight (lessons, permissions, risks, goals, live releases, what waits on the editor) and
// the diary. Reuses the book's own pure views so every count and rule matches what the editor sees. Pure: no I/O.
import { attentionOf } from './attention';
import { bands } from './bands';
import { diaryDays } from './diary';
import { type ExportContext, type ExportFile, frontmatter } from './export-shared';
import { goals } from './goals';
import { lessons } from './lessons';
import { livePart } from './live';
import { BAND_WORDS } from './oversight-types';
import { EDITOR } from './people';
import { risks } from './risks';
import { deliversProduct } from './study';
import { titleOf } from './views';

export type OversightIndexRow = { title: string; path: string; summary: string };

export function exportOversight(ctx: ExportContext, out: ExportFile[]): OversightIndexRow[] {
  const index: OversightIndexRow[] = [];

  if (deliversProduct(ctx.now)) {
    const allLessons = lessons(ctx.now);
    if (allLessons.length) {
      const lines = [frontmatter({ kind: 'lessons', count: allLessons.length }), '# Lessons (Rules to Follow)', '', 'Read these before making changes in the areas they cover. Flagged lessons have been broken more than once.', ''];
      for (const l of allLessons) {
        lines.push(`## ${l.flagged ? '[FLAGGED] ' : ''}${l.lesson.body.rule}`, '', `- **Areas:** ${l.lesson.body.areas.join(', ') || 'general'}`, `- **Why:** ${l.lesson.body.why}`);
        if (l.slips.length) lines.push(`- **Slips (${l.slips.length}):** ${l.slips.map((s) => s.body.text).join('; ')}`);
        lines.push('');
      }
      out.push({ path: 'oversight/lessons.md', data: lines.join('\n'), kind: 'oversight', title: 'Lessons' });
      index.push({ title: 'Lessons', path: 'oversight/lessons.md', summary: `${allLessons.length} rules (${allLessons.filter((l) => l.flagged).length} flagged)` });
    }

    const byBand = bands(ctx.now);
    const totalBands = byBand.alone.length + byBand.reviewed.length + byBand.editor.length;
    if (totalBands) {
      const lines = [frontmatter({ kind: 'permissions', count: totalBands }), '# Permissions (Who May Do What)', ''];
      for (const key of ['editor', 'reviewed', 'alone'] as const) {
        if (!byBand[key].length) continue;
        lines.push(`## ${BAND_WORDS[key].title}`, `*${BAND_WORDS[key].sub}*`, '');
        for (const b of byBand[key]) lines.push(`- **${b.body.action}** — ${b.body.why}`);
        lines.push('');
      }
      out.push({ path: 'oversight/permissions.md', data: lines.join('\n'), kind: 'oversight', title: 'Permissions' });
      index.push({ title: 'Permissions', path: 'oversight/permissions.md', summary: `${totalBands} action boundaries` });
    }

    const allRisks = risks(ctx.now);
    if (allRisks.length) {
      const lines = [frontmatter({ kind: 'risks', count: allRisks.length }), '# Risks and Technical Debt', ''];
      for (const r of allRisks) {
        lines.push(`## [${r.body.state.toUpperCase()}] ${r.body.title} (${r.body.kind})`, '', `- **Likelihood / Impact:** ${r.body.likelihood} / ${r.body.impact}`, `- **Cost:** ${r.body.cost}`, `- **Pay down:** ${r.body.payDown}`);
        if (r.body.work) lines.push(`- **Work:** ${titleOf(ctx.now, r.body.work)}`);
        lines.push('');
      }
      out.push({ path: 'oversight/risks.md', data: lines.join('\n'), kind: 'oversight', title: 'Risks & Debt' });
      index.push({ title: 'Risks & Debt', path: 'oversight/risks.md', summary: `${allRisks.filter((r) => r.body.state === 'open').length} open of ${allRisks.length}` });
    }

    const allGoals = goals(ctx.now);
    if (allGoals.length) {
      const lines = [frontmatter({ kind: 'goals', count: allGoals.length }), '# Goals and Results', ''];
      for (const g of allGoals) {
        const latest = g.latest ? `${g.latest.body.value} ${g.goal.body.unit} (${g.latest.body.measuredOn})` : 'no readings yet';
        lines.push(`## ${g.goal.body.title} ${g.met ? '(Met)' : ''}`, '', `- **Measure:** ${g.goal.body.measure}`, `- **Target:** ${g.goal.body.higherIsBetter ? '>=' : '<='} ${g.goal.body.target} ${g.goal.body.unit}${g.goal.body.by ? ` by ${g.goal.body.by}` : ''}`, `- **Latest:** ${latest}`);
        if (g.serving.length) lines.push(`- **Served by:** ${g.serving.map((s) => s.work.body.title).join(', ')}`);
        lines.push('');
      }
      out.push({ path: 'oversight/goals.md', data: lines.join('\n'), kind: 'oversight', title: 'Goals' });
      index.push({ title: 'Goals', path: 'oversight/goals.md', summary: `${allGoals.filter((g) => g.met).length}/${allGoals.length} met` });
    }

    const live = livePart(ctx.now);
    if (live.length) {
      const lines = [frontmatter({ kind: 'live', count: live.length }), '# What Is Live', ''];
      for (const p of live) {
        lines.push(`## ${p.part}`, '', `- **Where:** ${p.now.body.where}`, `- **Commit:** \`${p.now.body.sha}\` (${p.confirmed ? 'confirmed' : 'inferred'})`, `- **Deployed:** ${p.now.body.deployedAt} by ${p.now.body.by}`, `- **Undo:** ${p.now.body.undo}`, ...(p.now.body.note ? [`- **Note:** ${p.now.body.note}`] : []), '');
      }
      out.push({ path: 'oversight/live.md', data: lines.join('\n'), kind: 'oversight', title: 'What Is Live' });
      index.push({ title: 'What Is Live', path: 'oversight/live.md', summary: `${live.length} deployed parts` });
    }

    const attention = attentionOf(ctx.book, ctx.now, EDITOR, ctx.today);
    if (attention.count > 0) {
      const lines = [frontmatter({ kind: 'waiting', count: attention.count }), '# Waiting on the Editor', ''];
      if (attention.asks.length) lines.push('## Open Asks', ...attention.asks.map((a) => `- **${a.subject}** (${a.needs})${a.text ? `: ${a.text.replace(/\s+/g, ' ').slice(0, 200)}` : ''}`), '');
      if (attention.readingList?.papers.length) lines.push('## Papers Waiting for Approval', ...attention.readingList.papers.map((p) => `- ${p.subject}`), '');
      out.push({ path: 'oversight/waiting.md', data: lines.join('\n'), kind: 'oversight', title: 'Waiting on Editor' });
      index.push({ title: 'Waiting on Editor', path: 'oversight/waiting.md', summary: `${attention.count} items waiting` });
    }
  }

  const days = diaryDays(ctx.now);
  if (days.length) {
    const lines = [frontmatter({ kind: 'diary', days: days.length }), '# Diary', ''];
    for (const d of days) {
      const recorded = d.recorded.filter((r) => r.kind !== 'commit');
      if (!d.headline && !d.done.length && !d.next.length && !d.waiting.length && !recorded.length) continue;
      lines.push(`## ${d.day}${d.headline ? ` — ${d.headline}` : ''}`, '');
      if (d.done.length) lines.push('**Done:**', ...d.done.map((i) => `- ${i.text}${i.work ? ` *(${i.work.feature}: ${i.work.title})*` : ''}`), '');
      if (d.next.length) lines.push('**Next:**', ...d.next.map((i) => `- ${i.text}`), '');
      if (d.waiting.length) lines.push('**Waiting:**', ...d.waiting.map((i) => `- ${i.text}`), '');
      if (recorded.length) lines.push('**Recorded:**', ...recorded.map((r) => `- [${r.kind}] ${r.text}`), '');
    }
    out.push({ path: 'diary/diary.md', data: lines.join('\n'), kind: 'diary', title: 'Diary' });
    index.push({ title: 'Diary', path: 'diary/diary.md', summary: `${days.length} days recorded` });
  }

  return index;
}
