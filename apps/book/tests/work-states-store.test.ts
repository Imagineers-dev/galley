// The states of every version of a book's work, read from a throwaway database: oldest first, only work, only the
// book asked for, and only up to the time asked for.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { BookRecord } from '../lib/book/types';
import { throwawayDatabase } from './helpers/db';

let db: Awaited<ReturnType<typeof throwawayDatabase>>;
let records: typeof import('../lib/store/records');

const version = (book: string, id: string, kind: BookRecord['kind'], at: string, state: string): BookRecord =>
  ({ book, id, kind, by: 'agent:claude', at, replaces: null, body: { state, title: id } });

beforeAll(async () => {
  db = await throwawayDatabase('book_work_states');
  records = await import('../lib/store/records');
  await records.appendAll([
    version('shop', 'work:a/one', 'work', '2026-11-20T10:00:00.000Z', 'now'),
    version('shop', 'work:a/one', 'work', '2026-11-25T10:00:00.000Z', 'done'),
    version('shop', 'work:a/two', 'work', '2026-11-22T10:00:00.000Z', 'next'),
    version('shop', 'feature:a', 'feature', '2026-11-21T10:00:00.000Z', 'now'),
    version('other', 'work:b/one', 'work', '2026-11-21T10:00:00.000Z', 'now'),
  ]);
}, 60_000);
afterAll(async () => db?.drop());

describe('the states of a book’s work over time', () => {
  it('reads every version of every piece of work in one book, oldest first', async () => {
    expect(await records.workStates('shop')).toEqual([
      { id: 'work:a/one', at: '2026-11-20T10:00:00.000Z', state: 'now' },
      { id: 'work:a/two', at: '2026-11-22T10:00:00.000Z', state: 'next' },
      { id: 'work:a/one', at: '2026-11-25T10:00:00.000Z', state: 'done' },
    ]);
  });

  it('reads only up to the time asked for', async () => {
    expect((await records.workStates('shop', { asOf: '2026-11-23T00:00:00.000Z' })).map((s) => s.state)).toEqual(['now', 'next']);
  });
});
