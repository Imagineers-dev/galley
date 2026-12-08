// How work flows through one book, read once per request as the book stands (or stood, on the day it is read as of):
// the pipeline of every piece by stage, and the work week by week. A study book has steps, not stages, so it has none.
import { cache } from 'react';
import { workWaiting } from '../book/attention';
import { endOfDay } from '../book/days';
import { pipeline } from '../book/pipeline';
import { isStudy } from '../book/study';
import { workWeeks } from '../book/weeks';
import { workDays } from '../book/work-history';
import { loadBook } from '../load';
import { workStates } from '../store/records';
import { getAttention } from './attention';
import { today } from './clock';

export const flowOf = cache(async (book: string) => {
  const [{ now, asOf }, attention] = await Promise.all([loadBook(book), getAttention(book)]);
  if (isStudy(now)) return null;
  const day = asOf ?? today();
  const days = workDays(now, await workStates(book, asOf ? { asOf: endOfDay(asOf) } : {}));
  return { pipeline: pipeline(now, days, workWaiting(now, attention), day), weeks: workWeeks(days, day) };
});
