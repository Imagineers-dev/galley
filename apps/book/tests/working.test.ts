// Who is working on what right now: agents heard in the last hour, on the piece and part they said, and the rest as
// heard in the book without saying where; an agent heard by this server is kept in memory, never in the book.
import { describe, expect, it } from 'vitest';
import { partsId } from '../lib/book/parts';
import type { BookRecord } from '../lib/book/types';
import { ids } from '../lib/book/types';
import { current } from '../lib/book/views';
import { type Presence, liveWorks, working } from '../lib/book/working';
import { heard, presenceIn, saying } from '../lib/server/presence';

const WORK = ids.work('tasks', 'goal');
const rec = (id: string, kind: BookRecord['kind'], body: object): BookRecord =>
  ({ book: 'b', id, kind, by: 'agent:claude', at: '2026-11-20T10:00:00.000Z', replaces: null, body: body as Record<string, unknown> });
const work = (id: string, state: string) => rec(id, 'work', { feature: 'feature:tasks', title: 'Goal', slug: id.split('/')[1], on: '2026-11-18', state, summary: 's', origin: { words: 'w', saidOn: '2026-11-18' } });
const now = current([
  rec('feature:tasks', 'feature', { title: 'Tasks', slug: 'tasks', forWriter: 'x' }),
  work(WORK, 'now'), work(ids.work('tasks', 'old'), 'done'),
  rec(partsId(WORK), 'parts', { work: WORK, parts: [{ title: 'Watch', state: 'done', tried: 't' }, { title: 'Check', state: 'now' }] }),
]);
const AT = '2026-12-08T12:00:00.000Z';
const minutesAgo = (m: number) => new Date(Date.parse(AT) - m * 60_000).toISOString();
const said = (who: string, m: number, work = WORK, part?: number): Presence => ({ who, heard: minutesAgo(m), said: { work, part, line: 'Writing the checks', at: minutesAgo(m) } });

describe('who is working now', () => {
  it('puts an agent on the piece and part it said, with how many parts there are', () => {
    expect(working(now, [said('agent:codex', 3, WORK, 2)], AT).byWork.get(WORK)).toEqual([
      { who: 'codex', work: WORK, part: { n: 2, title: 'Check', of: 2 }, line: 'Writing the checks', said: minutesAgo(3), heard: minutesAgo(3) },
    ]);
  });

  it("names a repository's script by its repository", () => {
    expect(working(now, [said('repo:example-app', 1)], AT).byWork.get(WORK)?.[0].who).toBe('example-app');
  });

  it('lists the pieces in progress with the one spoken of latest first, and everyone on each', () => {
    const OTHER = ids.work('tasks', 'other');
    const both = current([...now.values(), work(OTHER, 'now')]);
    const live = liveWorks(working(both, [said('agent:codex', 9), said('agent:claude', 2, OTHER), said('repo:example-app', 5)], AT));
    expect(live.map((l) => [l.work, l.on.map((o) => o.who)])).toEqual([[OTHER, ['claude']], [WORK, ['example-app', 'codex']]]);
  });

  it('shows agents heard in the last hour only', () => {
    const w = working(now, [said('agent:codex', 59), said('agent:claude', 61)], AT);
    expect([w.byWork.size, w.elsewhere.map((e) => e.who)]).toEqual([0, ['codex']]);
  });

  it('keeps an agent that said nothing, or said a finished or unknown piece, as heard but not on a piece', () => {
    const w = working(now, [{ who: 'agent:a', heard: minutesAgo(1) }, said('agent:b', 2, ids.work('tasks', 'old')), said('agent:c', 2, 'work:tasks/none')], AT);
    expect([w.byWork.size, w.elsewhere.map((e) => [e.who, e.why])]).toEqual([0, [['a', 'unsaid'], ['b', 'gone'], ['c', 'gone']]]);
  });

  it('puts nobody on a piece a newer one replaced', () => {
    const newer = { ...work(ids.work('tasks', 'goal-again'), 'now'), replaces: WORK };
    const w = working(current([...now.values(), newer]), [said('agent:codex', 1)], AT);
    expect([w.byWork.size, w.elsewhere.map((e) => e.who)]).toEqual([0, ['codex']]);
  });

  it('lets a line go a quarter of an hour after it was said, however recently the agent was heard', () => {
    const old: Presence = { ...said('agent:codex', 20, WORK, 2), heard: minutesAgo(1) };
    const w = working(now, [old], AT);
    expect([w.byWork.size, w.elsewhere]).toEqual([0, [{ who: 'codex', heard: minutesAgo(1), why: 'unsaid' }]]);
  });

  it('names no part once the part it named is done', () => {
    expect(working(now, [said('agent:codex', 1, WORK, 1)], AT).byWork.get(WORK)?.[0].part).toBeNull();
  });

  it('says no part when the part named is not one the piece has', () => {
    expect(working(now, [said('agent:codex', 1, WORK, 9)], AT).byWork.get(WORK)?.[0].part).toBeNull();
  });
});

describe('what the server hears', () => {
  it('keeps what an agent said when it is heard again, and the latest heard first', () => {
    saying('heard-book', 'agent:codex', { work: WORK, part: 1, line: 'Starting' }, minutesAgo(5));
    heard('heard-book', 'agent:codex', minutesAgo(1));
    heard('heard-book', 'agent:claude', minutesAgo(3));
    expect(presenceIn('heard-book')).toEqual([
      { who: 'agent:codex', heard: minutesAgo(1), said: { work: WORK, part: 1, line: 'Starting', at: minutesAgo(5) } },
      { who: 'agent:claude', heard: minutesAgo(3) },
    ]);
  });
});
