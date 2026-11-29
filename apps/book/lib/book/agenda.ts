// What the editor planned, read from a book's agendas: a day's items and where each stands, what earlier days left
// unfinished, and the days planned ahead. An item leaves its day only by being carried on to a later day (the later
// item names it in `from`) or settled from a later day; its own day keeps it as it was. Pure: records in, plan out.
import { type Agenda, type AgendaItem, type AgendaRef, agendaId } from './agenda-types';
import { dayOf } from './days';
import { type Current, type Entry, entries, entry } from './views';

/** Where an item stands: open, done on its day, moved on to a later day, or settled later (done after all, let go). */
export type ItemState = { is: 'open' } | { is: 'done' } | { is: 'moved'; to: string } | { is: 'settled'; as: 'done' | 'let-go'; on: string };
export type PlannedItem = AgendaItem & { state: ItemState };
export type LeftOver = { day: string; item: AgendaItem };

const named = (r: AgendaRef) => `${r.day}/${r.key}`;

/** The plan for one day, or undefined when nothing was ever planned for it. */
export function agendaOn(now: Current, day: string): Entry<Agenda> | undefined {
  const found = now.get(agendaId(day));
  return found?.kind === 'agenda' ? entry<Agenda>(found) : undefined;
}

const allDays = (now: Current) => entries<Agenda>(now, 'agenda').map((a) => a.body).sort((a, b) => a.day.localeCompare(b.day));

/** Every item a later day carried on or settled, with what became of it. */
function closures(now: Current): Map<string, ItemState> {
  const out = new Map<string, ItemState>();
  for (const a of allDays(now)) {
    for (const i of a.items) if (i.from) out.set(named(i.from), { is: 'moved', to: a.day });
    for (const s of a.settled ?? []) out.set(named(s), { is: 'settled', as: s.as, on: s.on ?? a.day });
  }
  return out;
}

/** A day's items, each with where it stands, in the order they were planned. */
export function itemsOn(now: Current, day: string): PlannedItem[] {
  const closed = closures(now);
  return (agendaOn(now, day)?.body.items ?? []).map((i) => ({ ...i, state: i.done ? { is: 'done' } : (closed.get(named({ day, key: i.key })) ?? { is: 'open' }) }));
}

/** The items of a day still to do, in the order they were planned. */
export const openOn = (now: Current, day: string): PlannedItem[] => itemsOn(now, day).filter((i) => i.state.is === 'open');

/** Whether an item was planned before its day began, or added on the day itself. */
export const plannedAhead = (item: AgendaItem, day: string) => dayOf(item.added) < day;

/**
 * The items of days before `day` still open: every one, however old, so nothing drops off the plan without the editor
 * saying so. Oldest day first.
 */
export function leftOversBefore(now: Current, day: string): LeftOver[] {
  const closed = closures(now);
  return allDays(now)
    .filter((a) => a.day < day)
    .flatMap((a) => a.items.filter((i) => !i.done && !closed.has(named({ day: a.day, key: i.key }))).map((item) => ({ day: a.day, item })));
}

/** The days after `day` with something still to do on them, soonest first. */
export const plannedAfter = (now: Current, day: string): { day: string; items: PlannedItem[] }[] =>
  allDays(now)
    .filter((a) => a.day > day)
    .map((a) => ({ day: a.day, items: itemsOn(now, a.day) }))
    .filter((d) => d.items.some((i) => i.state.is === 'open'));

/** The item named by a reference, if its day holds it. */
export const itemAt = (now: Current, ref: AgendaRef): AgendaItem | undefined =>
  agendaOn(now, ref.day)?.body.items.find((i) => i.key === ref.key);

/** A day's plan as an agent reads it: what is left to do, what is done, and what earlier days left over. */
export function dayForAgents(now: Current, day: string) {
  const items = itemsOn(now, day);
  const brief = (i: AgendaItem, on = day) => ({ key: i.key, text: i.text, ...(i.work ? { work: i.work } : {}), plannedAhead: plannedAhead(i, on) });
  return {
    day,
    toDo: items.filter((i) => i.state.is === 'open').map((i) => brief(i)),
    done: items.filter((i) => i.state.is === 'done').map((i) => i.text),
    leftOver: leftOversBefore(now, day).map((l) => ({ day: l.day, ...brief(l.item, l.day) })),
  };
}
