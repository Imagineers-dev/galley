// Changing the editor's plan for a day, for the website and agents alike. Each change is built inside the book's
// queue from the book as it stands, so two quick ticks never undo each other. An item leaves its day only by being
// carried on to a later day or settled from today, so every day keeps what was planned for it; a day that is over
// is never rewritten.
import { type Agenda, type AgendaItem, MAX_ITEM_LENGTH, agendaId, keyFor } from './book/agenda-types';
import { agendaOn, itemsOn } from './book/agenda';
import { isDay } from './book/days';
import { dayNamed } from './book/format';
import type { Current } from './book/views';
import type { Proposed } from './rules/check';
import { Refused, writeAll } from './write';

export type AgendaChange =
  | { do: 'add'; day: string; text: string; work?: string }
  | { do: 'done'; day: string; key: string; done: boolean }
  | { do: 'move'; day: string; key: string; to: string }
  | { do: 'let-go'; day: string; key: string };

const planOf = (now: Current, day: string): Agenda => agendaOn(now, day)?.body ?? { day, items: [] };

const version = (by: string, agenda: Agenda): Proposed => ({
  id: agendaId(agenda.day), kind: 'agenda', by, replaces: null,
  body: { day: agenda.day, items: agenda.items, ...(agenda.settled?.length ? { settled: agenda.settled } : {}) },
});

const withItem = (agenda: Agenda, item: Omit<AgendaItem, 'key'>): Agenda =>
  ({ ...agenda, items: [...agenda.items, { key: keyFor(item.text, agenda.items.map((i) => i.key)), ...item }] });

const settle = (agenda: Agenda, ref: { day: string; key: string }, as: 'done' | 'let-go', on?: string): Agenda =>
  ({ ...agenda, settled: [...(agenda.settled ?? []), { ...ref, as, ...(on && on !== agenda.day ? { on } : {}) }] });

/** The item as it stands on its day; refused when it is gone or no longer open (and `open` is asked). */
function found(now: Current, day: string, key: string, open: boolean) {
  const item = itemsOn(now, day).find((i) => i.key === key);
  if (!item) throw new Refused([`${day} holds no item "${key}"; the plan may have changed since you looked.`]);
  const { state } = item;
  if (open && state.is === 'moved') throw new Refused([`"${item.text}" was moved to ${dayNamed(state.to)}.`]);
  if (open && state.is === 'settled') throw new Refused([`"${item.text}" was already ${state.as === 'done' ? 'marked done' : 'let go'}.`]);
  return item;
}

function build(now: Current, by: string, today: string, change: AgendaChange, at: string): Proposed[] {
  const past = change.day < today;
  if (change.do === 'add') {
    if (past) throw new Refused([`${dayNamed(change.day)} is over: plan today or a later day.`]);
    const text = change.text.replace(/\s+/g, ' ').trim();
    if (!text) throw new Refused(['Say what you will work on, in one line.']);
    if (text.length > MAX_ITEM_LENGTH) throw new Refused([`Say it in ${MAX_ITEM_LENGTH} characters or fewer: a line on a plan, not a note.`]);
    return [version(by, withItem(planOf(now, change.day), { text, ...(change.work ? { work: change.work } : {}), added: at }))];
  }
  const ref = { day: change.day, key: change.key };
  if (change.do === 'move') {
    const item = found(now, change.day, change.key, true);
    if (item.state.is === 'done') throw new Refused([`"${item.text}" is done.`]);
    if (!isDay(change.to) || change.to <= change.day || change.to < today) throw new Refused(['Move it to a later day, today or after.']);
    const { key: _k, state: _s, done: _d, ...rest } = item;
    return [version(by, withItem(planOf(now, change.to), { ...rest, added: at, from: ref }))];
  }
  if (past) {
    const item = found(now, change.day, change.key, true);
    if (item.state.is === 'done' || (change.do === 'done' && !change.done)) throw new Refused([`"${item.text}" of ${dayNamed(change.day)} is settled as it is.`]);
    return [version(by, settle(planOf(now, today), ref, change.do === 'done' ? 'done' : 'let-go'))];
  }
  const plan = planOf(now, change.day);
  const item = found(now, change.day, change.key, change.do === 'let-go' || change.done);
  if (change.do === 'done') {
    const { state: _s, done: _d, ...open } = item;
    return [version(by, { ...plan, items: plan.items.map((i) => (i.key === item.key ? (change.done ? { ...open, done: true as const } : open) : i)) })];
  }
  if (item.state.is === 'done') throw new Refused([`"${item.text}" is done; tick it again first to take that back.`]);
  // Letting go of a plan for today or ahead takes it off; one carried from an earlier day is settled as let go, today.
  const without = { ...plan, items: plan.items.filter((i) => i.key !== item.key) };
  return [version(by, item.from ? settle(without, item.from, 'let-go', today) : without)];
}

/** Makes one change to the plan, as of `today` in the book's time zone. Returns the new versions of the days it changed. */
export function changeAgenda(book: string, by: string, today: string, change: AgendaChange) {
  if (!isDay(change.day)) return Promise.reject(new Refused(['A day is written YYYY-MM-DD.']));
  return writeAll(book, (now) => build(now, by, today, change, new Date().toISOString()));
}
