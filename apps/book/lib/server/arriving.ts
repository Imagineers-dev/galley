// What the Sorting page and the count beside it read: meetings waiting for the editor or the sorting agent, the
// rules, recent placements and moves that stopped part way. Sorting belongs to no book, so this reads sorting's own
// store, never a book.
import { type Rule, sentenceOf } from '../book/sorting-rules';
import type { Move } from '../move-meeting';
import type { Placement, Waiting } from '../sorting/arrive';
import { all } from '../store/sorting';

const DAY_MS = 86_400_000;

/** Why the editor's last sorting change was refused, for the Sorting page to show. */
export const SORTING_REFUSAL_COOKIE = 'galley_sorting_refused';

/** A waiting meeting is the editor's when the rules disagree or the agent was unsure. */
const forEditor = (w: Waiting) => Boolean(w.conflict || w.guesses);

export async function sortingView() {
  const waiting = await all<Waiting>('arrival');
  const forAgent = waiting.filter((w) => !forEditor(w.body));
  const oldest = forAgent.at(-1);
  return {
    forYou: waiting.filter((w) => forEditor(w.body)),
    forAgent,
    /** The sorting agent has not run for a day: a meeting has waited for it that long. */
    stale: oldest !== undefined && Date.now() - Date.parse(oldest.at) > DAY_MS,
    rules: (await all<Rule>('rule')).map((r) => ({ ...r.body, sentence: sentenceOf(r.body) })),
    placed: (await all<Placement>('placement')).slice(0, 20),
    unfinished: (await all<Move>('move')).filter((m) => !m.body.done),
  };
}

/** How many meetings wait on the editor: for a choice, or for a sorting agent that has stopped. */
export async function sortingCount(): Promise<number> {
  const view = await sortingView();
  return view.forYou.length + view.unfinished.length + (view.stale ? view.forAgent.length : 0);
}
