// Every piece of work in one picture: those not started, then each piece under way at the stage it has reached, with
// how long it has been there and whether it waits on the editor. Pure: a book's records, the day each piece began
// (lib/book/work-history.ts), what waits and the day in; the pipeline out. A study book has steps, not stages, so it
// has no pipeline.
import { dayOf, daysBetween } from './days';
import type { Work } from './types';
import { type Current, type Entry, entries, replacedBy, titleOf } from './views';
import type { WorkDays } from './work-history';
import { STAGES, latest, workStages } from './work-stages';

export type PipelinePiece = { id: string; title: string; feature: string; days: number; waits: boolean };
export type PipelineColumn = { name: string; short: string; pieces: PipelinePiece[] };
export type Pipeline = { columns: PipelineColumn[]; finished: number };

const laterDay = (a: string, b: string) => (a > b ? a : b);

/**
 * Where a piece under way is, and the day it got there: the day the latest of its stages was finished, and never before
 * the day it began. Stages are not always finished in order, so this is when it last moved forward.
 */
function reached(now: Current, work: Entry<Work>, began: string): { stage: number; day: string } {
  const stages = workStages(now, work);
  const current = stages.findIndex((s) => s.state === 'current');
  const moved = latest(stages.map((s) => s.at));
  // Every stage finished or without a record, and still under way: it is at the last stage.
  return { stage: current >= 0 ? current : stages.length - 1, day: moved ? laterDay(dayOf(moved), began) : began };
}

/** The pipeline on `today`: the longest waiting first in each column. */
export function pipeline(now: Current, days: Map<string, WorkDays>, waiting: Set<string>, today: string): Pipeline {
  const replaced = replacedBy(now);
  const works = entries<Work>(now, 'work').filter((w) => !replaced.has(w.id));
  const piece = (w: Entry<Work>, since: string): PipelinePiece =>
    ({ id: w.id, title: w.body.title, feature: titleOf(now, w.body.feature), days: daysBetween(since, today), waits: waiting.has(w.id) });
  const columns: PipelineColumn[] = [{ name: 'Not started', short: 'Next' }, ...STAGES].map((s) => ({ ...s, pieces: [] }));
  for (const w of works) {
    if (w.body.state === 'next') columns[0].pieces.push(piece(w, dayOf(w.firstAt)));
    if (w.body.state !== 'now') continue;
    const { stage, day } = reached(now, w, days.get(w.id)?.started ?? w.body.on);
    columns[stage + 1].pieces.push(piece(w, day));
  }
  for (const c of columns) c.pieces.sort((a, b) => b.days - a.days || a.title.localeCompare(b.title));
  return { columns, finished: works.filter((w) => w.body.state === 'done').length };
}
