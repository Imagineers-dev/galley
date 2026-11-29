// The editor's plan for a day in one book: what they mean to work on that day, written that morning or days ahead.
// One record per book per day (`agenda:<day>`), each version the whole day. A day that is over is never rewritten:
// what was left of it is carried into a later day (`from`) or settled there (`settled`), so every day keeps what
// was planned for it. Called an agenda, not a plan, because "plan" is already the paper "How it gets built".
import { slugify } from './types';

/** One item on a day, named by its key. */
export type AgendaRef = { day: string; key: string };

export type AgendaItem = {
  key: string;
  text: string;
  /** The piece of work it is about, when it is about one. */
  work?: string;
  /** When it was put on a day (ISO): before the day began, it was planned ahead; on the day, it was added then. */
  added: string;
  done?: true;
  /** The item of an earlier day this one carries on. */
  from?: AgendaRef;
};

/**
 * An item of an earlier day closed without being carried on: done after all, or let go. It is written into the plan of
 * the day it was closed on, or, when a carried copy ahead is let go, into that day's plan with `on`, the real day.
 */
export type Settled = AgendaRef & { as: 'done' | 'let-go'; on?: string };

/** The longest line an item may be. */
export const MAX_ITEM_LENGTH = 200;

export type Agenda = { day: string; items: AgendaItem[]; settled?: Settled[] };

export const agendaId = (day: string) => `agenda:${day}`;

/** A day holds this many items at most: a plan, not a backlog. */
export const MAX_AGENDA_ITEMS = 40;

/** A key for a new item, from its words, unlike every key already on the day. */
export function keyFor(text: string, taken: string[]): string {
  const base = slugify(text).slice(0, 40).replace(/-$/, '') || 'item';
  let key = base;
  for (let n = 2; taken.includes(key); n += 1) key = `${base}-${n}`;
  return key;
}
