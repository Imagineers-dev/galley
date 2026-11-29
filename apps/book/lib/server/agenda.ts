// The editor's plan as a page draws it: the day it is about (the day being read, or today), what can be changed on
// it, and how an item's work is named and linked. Read once per request with the book.
import { type Current, titleOf } from '../book/views';
import { href } from '../routes';
import { loadBook } from '../load';
import { cookies } from 'next/headers';
import { isEditor } from './session';
import { today } from './clock';

export async function planContext(book: string) {
  const { now, asOf } = await loadBook(book);
  const day = asOf ?? today();
  const editable = !asOf && (await isEditor());
  return { now, day, today: today(), past: !!asOf, editable };
}

export const PLAN_REFUSAL_COOKIE = 'galley_plan_refused';

/** Why the editor's last change to the plan was refused, when the page was sent here with its mark. */
export async function planRefusal(mark: string | undefined): Promise<string | undefined> {
  const value = (await cookies()).get(PLAN_REFUSAL_COOKIE)?.value ?? '';
  return mark && /^[0-9a-f]{16}$/.test(mark) && value.startsWith(`${mark}|`) ? value.slice(mark.length + 1) : undefined;
}

/** An item's work as the plan shows it: its title and its page, while the book holds it. */
export const workOf = (book: string, now: Current) => (id: string) =>
  now.get(id)?.kind === 'work' ? { title: titleOf(now, id), href: href.work(book, id) } : undefined;
