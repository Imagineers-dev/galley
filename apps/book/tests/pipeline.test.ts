// The pipeline: every piece of work in one picture, at the stage it has reached, with how long it has been there.
import { describe, expect, it } from 'vitest';
import { pipeline } from '../lib/book/pipeline';
import type { BookRecord } from '../lib/book/types';
import { ids } from '../lib/book/types';
import { current } from '../lib/book/views';
import { type WorkState, workDays } from '../lib/book/work-history';

const at = (day: string, hour = 10) => `${day}T${String(hour).padStart(2, '0')}:00:00.000Z`;
const rec = (id: string, kind: BookRecord['kind'], body: object, when: string, by = 'agent:claude'): BookRecord =>
  ({ book: 'b', id, kind, by, at: when, replaces: null, body: body as Record<string, unknown> });
const feature = rec('feature:scene', 'feature', { title: 'Scene', slug: 'scene', forWriter: 'x' }, at('2026-11-01'));
const work = (slug: string, state: string, on: string, written = at(on), more: object = {}) =>
  rec(ids.work('scene', slug), 'work', { feature: 'feature:scene', title: slug, slug, on, state, summary: 's', origin: { words: 'w', saidOn: on }, ...more }, written);
/** The work's own Why, written on `day` and approved at `approvedAt`. */
function approvedWhy(slug: string, day: string, approvedAt: string): BookRecord[] {
  const workId = ids.work('scene', slug);
  const paper = rec(ids.paper(workId, 'intent', 'editor'), 'paper', { work: workId, kind: 'intent', for: 'editor', text: 'Why.' }, at(day));
  return [paper, rec(`approval:${slug}`, 'approval', { paper: paper.id, verdict: 'approved', paperAt: paper.at }, approvedAt, 'editor')];
}

const TODAY = '2026-11-30';
/** The board, with each piece's versions as its records say, plus any earlier states given. */
function board(records: BookRecord[], waiting: string[] = [], earlier: WorkState[] = []) {
  const now = current([feature, ...records]);
  const states = [...earlier, ...records.filter((r) => r.kind === 'work').map((r) => ({ id: r.id, at: r.at, state: String(r.body.state) }))];
  return pipeline(now, workDays(now, states), new Set(waiting), TODAY);
}
const column = (records: BookRecord[], short: string, waiting: string[] = []) => board(records, waiting).columns.find((c) => c.short === short)?.pieces ?? [];

describe('the pipeline', () => {
  it('has a column for work not started, then one for each of the eight stages', () => {
    expect(board([]).columns.map((c) => c.short)).toEqual(['Next', 'Why', 'What', 'How', 'Build', 'Test', 'Review', 'Release', 'Watch']);
  });

  it('puts work not started first, counting the days since it was written down', () => {
    expect(column([work('later', 'next', '2026-11-20')], 'Next')).toMatchObject([{ title: 'later', feature: 'Scene', days: 10 }]);
  });

  it('puts work under way with nothing recorded at its Why, counting from the day it began', () => {
    expect(column([work('draft', 'now', '2026-11-26')], 'Why')).toMatchObject([{ title: 'draft', days: 4 }]);
  });

  it('counts from the day it last moved forward: an approved Why puts it at What, counted from the approval', () => {
    const records = [work('draft', 'now', '2026-11-20'), ...approvedWhy('draft', '2026-11-21', at('2026-11-25'))];
    expect(column(records, 'Why')).toEqual([]);
    expect(column(records, 'What')).toMatchObject([{ title: 'draft', days: 5 }]);
  });

  it('never counts from before the day the work began, so papers written before it do not make it look stuck', () => {
    const records = [work('draft', 'now', '2026-11-28'), ...approvedWhy('draft', '2026-11-02', at('2026-11-03'))];
    expect(column(records, 'What')).toMatchObject([{ days: 2 }]);
  });

  it('counts finished work but does not place it, and leaves out work something replaced', () => {
    const replaced = work('old', 'done', '2026-11-02');
    const records = [work('a', 'done', '2026-11-02'), replaced, rec(ids.work('scene', 'new'), 'work', { ...work('new', 'next', '2026-11-29').body }, at('2026-11-29'))];
    records[2] = { ...records[2], replaces: replaced.id };
    const result = board(records);
    expect(result.finished).toBe(1);
    expect(result.columns.flatMap((c) => c.pieces).map((p) => p.title)).toEqual(['new']);
  });

  it('counts work planned ahead from the day it began, not the day it was planned', () => {
    const planned = work('draft', 'now', '2026-11-02', at('2026-11-26'));
    const result = board([planned], [], [{ id: planned.id, at: at('2026-11-02'), state: 'next' }]);
    expect(result.columns.find((c) => c.short === 'Why')?.pieces).toMatchObject([{ title: 'draft', days: 4 }]);
  });

  it('marks the pieces that wait on the editor', () => {
    const records = [work('a', 'now', '2026-11-26'), work('b', 'now', '2026-11-26')];
    expect(column(records, 'Why', [ids.work('scene', 'b')]).map((p) => [p.title, p.waits])).toEqual([['a', false], ['b', true]]);
  });

  it('shows the piece that has waited longest first', () => {
    const records = [work('young', 'now', '2026-11-29'), work('old', 'now', '2026-11-10')];
    expect(column(records, 'Why').map((p) => p.title)).toEqual(['old', 'young']);
  });
});
