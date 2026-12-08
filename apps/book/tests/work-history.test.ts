// When each piece of work began and was finished, from the states of its versions.
import { describe, expect, it } from 'vitest';
import type { BookRecord } from '../lib/book/types';
import { ids } from '../lib/book/types';
import { current } from '../lib/book/views';
import { type WorkState, finishedOn, startedOn, workDays } from '../lib/book/work-history';

const at = (day: string) => `${day}T10:00:00.000Z`;
const versions = (...steps: [string, string][]): WorkState[] => steps.map(([day, state]) => ({ id: 'work:scene/a', at: at(day), state }));

describe('when a piece of work began', () => {
  it('is the day its first version that was not "next" was written, for work planned ahead', () => {
    expect(startedOn(versions(['2026-11-02', 'next'], ['2026-11-26', 'now']), '2026-11-02')).toBe('2026-11-26');
  });

  it('is its own day when it was added already begun, so work written down later keeps its day', () => {
    expect(startedOn(versions(['2026-11-20', 'now']), '2026-10-01')).toBe('2026-10-01');
  });

  it('is unknown while it has not begun', () => {
    expect(startedOn(versions(['2026-11-20', 'next']), '2026-11-20')).toBeNull();
  });
});

describe('when a piece of work was finished', () => {
  it('is when its last run of done versions began', () => {
    expect(finishedOn(versions(['2026-11-18', 'now'], ['2026-11-25', 'done'], ['2026-11-27', 'done']))).toBe('2026-11-25');
    expect(finishedOn(versions(['2026-11-18', 'done'], ['2026-11-20', 'now'], ['2026-11-26', 'done']))).toBe('2026-11-26');
  });

  it('is unknown when every version said done: it was finished before the book recorded it', () => {
    expect(finishedOn(versions(['2026-11-18', 'done'], ['2026-11-20', 'done']))).toBeNull();
  });
});

describe('the days of a book’s work', () => {
  const work = (slug: string, state: string, on: string, replaces: string | null = null): BookRecord =>
    ({ book: 'b', id: ids.work('scene', slug), kind: 'work', by: 'agent:claude', at: at(on), replaces, body: { feature: 'feature:scene', title: slug, slug, on, state } });

  it('reads each piece the book shows, says which were recorded already done, and leaves out replaced work', () => {
    const records = [work('a', 'done', '2026-11-18'), work('b', 'now', '2026-11-20', ids.work('scene', 'a')), work('c', 'next', '2026-11-21')];
    const states = records.map((r) => ({ id: r.id, at: r.at, state: String(r.body.state) }));
    expect(Object.fromEntries(workDays(current(records), states))).toEqual({
      [ids.work('scene', 'b')]: { recorded: '2026-11-20', started: '2026-11-20', finished: null, recordedDone: false },
      [ids.work('scene', 'c')]: { recorded: '2026-11-21', started: null, finished: null, recordedDone: false },
    });
  });
});
