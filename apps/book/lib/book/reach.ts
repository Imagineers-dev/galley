// How far a feature has come: its pieces of work done, under way and not started. Pure. It counts only the work the
// book holds, so it says how far along the work written down so far is, never how much of the product is finished.
import type { Work } from './types';
import { type Current, entries, replacedBy } from './views';

export type Reach = { done: number; underWay: number; next: number; total: number };

/** The work in these features, each piece once, leaving out any piece a newer one replaced. */
export function reach(now: Current, featureIds: string[]): Reach {
  const replaced = replacedBy(now);
  const inThem = new Set(featureIds);
  const works = entries<Work>(now, 'work').filter((w) => inThem.has(w.body.feature) && !replaced.has(w.id));
  const counted = (state: Work['state']) => works.filter((w) => w.body.state === state).length;
  return { done: counted('done'), underWay: counted('now'), next: counted('next'), total: works.length };
}
