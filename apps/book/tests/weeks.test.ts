// The book's work week by week: what began, what was finished, what was under way at each week's end, and how long
// finished work took. A piece recorded already finished belongs to no week; a piece planned ahead began when it started.
import { describe, expect, it } from 'vitest';
import type { BookRecord } from '../lib/book/types';
import { ids } from '../lib/book/types';
import { current } from '../lib/book/views';
import { workWeeks } from '../lib/book/weeks';
import { type WorkState, workDays } from '../lib/book/work-history';

const TODAY = '2026-11-30'; // a Monday
const at = (day: string) => `${day}T10:00:00.000Z`;
const work = (slug: string, state: string, on: string, replaces: string | null = null): BookRecord =>
  ({ book: 'b', id: ids.work('scene', slug), kind: 'work', by: 'agent:claude', at: at(on), replaces, body: { feature: 'feature:scene', title: slug, slug, on, state, summary: 's', origin: { words: 'w', saidOn: on } } });
const versions = (slug: string, ...steps: [string, string][]): WorkState[] => steps.map(([day, state]) => ({ id: ids.work('scene', slug), at: at(day), state }));

describe('week by week', () => {
  const records = [work('a', 'done', '2026-11-18'), work('b', 'now', '2026-11-24'), work('c', 'next', '2026-11-24'), work('d', 'done', '2026-11-17')];
  const states = [
    ...versions('d', ['2026-11-17', 'done']),
    ...versions('a', ['2026-11-18', 'now'], ['2026-11-25', 'done']),
    ...versions('b', ['2026-11-24', 'now']),
    ...versions('c', ['2026-11-24', 'next']),
  ];
  const weeksOf = (r: BookRecord[], st: WorkState[], count?: number) => { const now = current(r); return workWeeks(workDays(now, st), TODAY, count); };
  const result = weeksOf(records, states);

  it('runs from the week the book first held work to the week of today, Monday to Sunday', () => {
    expect(result.weeks.map((w) => [w.from, w.to])).toEqual([['2026-11-16', '2026-11-22'], ['2026-11-23', '2026-11-29'], ['2026-11-30', '2026-11-30']]);
  });

  it('counts what began, what was finished and what was under way at each week’s end; work not begun is not counted', () => {
    expect(result.weeks.map(({ started, finished, underWay }) => [started, finished, underWay])).toEqual([[1, 0, 1], [1, 1, 1], [0, 0, 1]]);
  });

  it('keeps work recorded already finished out of every week, and says how many', () => {
    expect(result.doneBefore).toBe(1);
  });

  it('says how long finished work took from start to done', () => {
    expect(result).toMatchObject({ took: 7, finishedIn: 1 });
  });

  it('leaves out a piece a newer one replaced', () => {
    const moved = work('b2', 'now', '2026-11-24', ids.work('scene', 'b'));
    const again = weeksOf([...records, moved], [...states, ...versions('b2', ['2026-11-24', 'now'])]);
    expect(again.weeks[1].started).toBe(1);
  });

  it('counts work planned ahead as begun the week it started, and not under way while it waited', () => {
    const planned = work('e', 'done', '2026-11-16');
    const late = weeksOf([...records, planned], [...states, ...versions('e', ['2026-11-16', 'next'], ['2026-11-26', 'now'], ['2026-11-27', 'done'])]);
    expect(late.weeks.map(({ started, finished, underWay }) => [started, finished, underWay])).toEqual([[1, 0, 1], [2, 2, 1], [0, 0, 1]]);
    expect(late.took).toBe(4); // the middle of 7 days and 1 day
  });

  it('begins in the week the book first held work: earlier work is under way in each week, not begun in one', () => {
    const early = work('f', 'now', '2026-09-28');
    const result = weeksOf([...records, { ...early, at: at('2026-11-20') }], [...states, { id: early.id, at: at('2026-11-20'), state: 'now' }]);
    expect(result.weeks[0]).toMatchObject({ from: '2026-11-16', started: 1, underWay: 2 });
  });

  it('shows only the latest weeks asked for', () => {
    expect(weeksOf(records, states, 2).weeks.map((w) => w.from)).toEqual(['2026-11-23', '2026-11-30']);
  });
});
