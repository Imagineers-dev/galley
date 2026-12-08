// When each piece of work began and was finished, read from the states of its versions. Pure. A piece's own day
// (`on`) is the day it was added, which for work planned ahead is not the day it began; so a piece began when its
// first version that was not "next" was written, or on its own day when it was added already begun (written later
// about earlier work). It was finished when its last run of done versions began.
import { dayOf } from './days';
import type { Work } from './types';
import { type Current, entries, replacedBy } from './views';

/** A piece of work's state in one of its versions, and when that version was written. */
export type WorkState = { id: string; at: string; state: string };
/** `recorded`: the day the book first held it. `finished` is null when it is not finished, or was recorded already
    finished, so no day is known. */
export type WorkDays = { recorded: string; started: string | null; finished: string | null; recordedDone: boolean };

/** The day a piece began, or null while it has not. */
export function startedOn(versions: WorkState[], on: string): string | null {
  const begun = versions.findIndex((v) => v.state !== 'next');
  if (begun < 0) return null;
  return begun === 0 ? on : dayOf(versions[begun].at);
}

/** The day a finished piece was finished; null when every version said done, for it was finished before the book knew. */
export function finishedOn(versions: WorkState[]): string | null {
  const open = versions.findLastIndex((v) => v.state !== 'done');
  return open >= 0 && open + 1 < versions.length ? dayOf(versions[open + 1].at) : null;
}

/** The days of every piece of work the book shows, leaving out any a newer piece replaced. */
export function workDays(now: Current, states: WorkState[]): Map<string, WorkDays> {
  const versions = new Map<string, WorkState[]>();
  for (const s of states) {
    const list = versions.get(s.id);
    if (list) list.push(s);
    else versions.set(s.id, [s]);
  }
  const replaced = replacedBy(now);
  const days = new Map<string, WorkDays>();
  for (const w of entries<Work>(now, 'work').filter((x) => !replaced.has(x.id))) {
    // The current version has the final word on its state, whatever the versions read up to now say.
    const own = versions.get(w.id) ?? [{ id: w.id, at: w.at, state: w.body.state }];
    const done = w.body.state === 'done';
    const finished = done ? finishedOn(own) : null;
    days.set(w.id, { recorded: dayOf(own[0].at), started: w.body.state === 'next' ? null : startedOn(own, w.body.on) ?? w.body.on, finished, recordedDone: done && finished === null });
  }
  return days;
}
