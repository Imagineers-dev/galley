// How far a feature has come: its work done, under way and not started, each piece once.
import { describe, expect, it } from 'vitest';
import { reach } from '../lib/book/reach';
import type { BookRecord } from '../lib/book/types';
import { ids } from '../lib/book/types';
import { current } from '../lib/book/views';

const rec = (id: string, kind: BookRecord['kind'], body: object, replaces: string | null = null): BookRecord =>
  ({ book: 'b', id, kind, by: 'agent:claude', at: '2026-11-20T10:00:00.000Z', replaces, body: body as Record<string, unknown> });
const work = (feature: string, slug: string, state: string, replaces: string | null = null) =>
  rec(ids.work(feature, slug), 'work', { feature: `feature:${feature}`, title: slug, slug, on: '2026-11-20', state, summary: 's', origin: { words: 'w', saidOn: '2026-11-20' } }, replaces);
const records = [
  work('scene', 'a', 'done'), work('scene', 'b', 'now'), work('scene', 'c', 'next'), work('scene', 'd', 'next'),
  work('spec', 'e', 'done'), work('other', 'f', 'now'),
];

describe('how far a feature has come', () => {
  it('counts the work in a feature by its state', () => {
    expect(reach(current(records), ['feature:scene'])).toEqual({ done: 1, underWay: 1, next: 2, total: 4 });
  });

  it('counts a feature with its parts together, and nothing outside them', () => {
    expect(reach(current(records), ['feature:scene', 'feature:spec'])).toEqual({ done: 2, underWay: 1, next: 2, total: 5 });
  });

  it('counts a piece once when a newer one replaced it', () => {
    const moved = work('scene', 'b2', 'now', ids.work('scene', 'b'));
    expect(reach(current([...records, moved]), ['feature:scene'])).toMatchObject({ underWay: 1, total: 4 });
  });
});
