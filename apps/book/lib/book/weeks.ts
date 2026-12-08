// The book's work, week by week: how many pieces began, how many were finished, and how many were under way when each
// week ended, with how long the typical finished piece took. Pure: the days each piece began and was finished
// (lib/book/work-history.ts) in; the weeks out.
import { addDays, daysBetween, weekOf } from './days';
import { median } from './numbers';
import type { WorkDays } from './work-history';

export type Week = { from: string; to: string; started: number; finished: number; underWay: number };
/** `doneBefore`: pieces recorded already finished, so no week holds their finish. `took`: days from start to done
    of the typical piece finished in these weeks; null when none was. */
export type Weeks = { weeks: Week[]; doneBefore: number; took: number | null; finishedIn: number };

/** The latest `count` weeks up to `today`, from the week the book first held work. Work begun before then (written
    down later) is not counted as begun in any week, but is under way in each until it was finished. */
export function workWeeks(days: Map<string, WorkDays>, today: string, count = 12): Weeks {
  const all = [...days.values()];
  const pieces = all.filter((p): p is WorkDays & { started: string } => p.started !== null && !p.recordedDone);
  const recorded = all.map((p) => p.recorded).sort()[0];
  const first = weekOf(recorded && recorded < today ? recorded : today);
  const weeks: Week[] = [];
  for (let from = weekOf(today); from >= first && weeks.length < count; from = addDays(from, -7)) {
    const to = addDays(from, 6) < today ? addDays(from, 6) : today;
    const inWeek = (day: string | null) => !!day && day >= from && day <= to;
    weeks.unshift({
      from, to,
      started: pieces.filter((p) => inWeek(p.started)).length,
      finished: pieces.filter((p) => inWeek(p.finished)).length,
      underWay: pieces.filter((p) => p.started <= to && !(p.finished && p.finished <= to)).length,
    });
  }
  const window = weeks[0]?.from ?? today;
  const finished = pieces.filter((p): p is typeof p & { finished: string } => !!p.finished && p.finished >= window);
  const took = finished.map((p) => daysBetween(p.started, p.finished));
  return { weeks, doneBefore: all.filter((p) => p.recordedDone).length, took: took.length ? Math.round(median(took)) : null, finishedIn: finished.length };
}
