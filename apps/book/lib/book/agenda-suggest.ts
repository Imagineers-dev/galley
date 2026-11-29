// What the editor might put on a day with one press: what the diary named as next, and the work under way, unless
// the day already holds it. Suggestions only: nothing goes on the plan until the editor adds it. Pure.
import { itemsOn } from './agenda';
import { MAX_ITEM_LENGTH } from './agenda-types';
import { diaryDays } from './diary';
import { raise } from './format';
import type { Work } from './types';
import { type Current, entries, replacedBy } from './views';

export type Suggestion = { text: string; work?: string };

/** The pieces of work under way, newest first: what an item on the plan may be about. */
export function workUnderWay(now: Current): { id: string; title: string }[] {
  const replaced = replacedBy(now);
  return entries<Work>(now, 'work')
    .filter((w) => w.body.state === 'now' && !replaced.has(w.id))
    .reverse()
    .map((w) => ({ id: w.id, title: w.body.title }));
}

export function suggestionsFor(now: Current, day: string, most = 6): Suggestion[] {
  const onDay = itemsOn(now, day);
  const has = (s: Suggestion) => onDay.some((i) => i.text.toLowerCase() === s.text.toLowerCase() || (s.work && i.work === s.work));
  const next = diaryDays(now).find((d) => d.next.length)?.next ?? [];
  const all: Suggestion[] = [
    ...next.map((l) => ({ text: raise(l.text.replace(/^(first|then|next):\s*/i, '')), ...(l.work && l.work.state !== 'done' && l.work.state !== 'replaced' ? { work: l.work.id } : {}) })),
    ...workUnderWay(now).map((w) => ({ text: w.title, work: w.id })),
  ];
  const seen = new Set<string>();
  const fits = (text: string) => (text.length <= MAX_ITEM_LENGTH ? text : `${text.slice(0, MAX_ITEM_LENGTH - 1).replace(/\s+\S*$/, '')}…`);
  return all.map((s) => ({ ...s, text: fits(s.text.replace(/\s+/g, ' ').trim()) })).filter((s) => !has(s) && !seen.has(s.text.toLowerCase()) && seen.add(s.text.toLowerCase())).slice(0, most);
}
