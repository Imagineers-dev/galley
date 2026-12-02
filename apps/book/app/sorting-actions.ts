'use server';
// The editor's changes to sorting: add or remove a rule, file a waiting meeting, move a meeting to another book, or
// finish a move that stopped. Signed in only; every redirect stays on this site (safeBack).
import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { safeBack } from '../lib/book/links';
import type { Rule } from '../lib/book/sorting-rules';
import { moveMeeting } from '../lib/move-meeting';
import { href, isBookName } from '../lib/routes';
import { SORTING_REFUSAL_COOKIE } from '../lib/server/arriving';
import { keepRefusal } from '../lib/server/refusal';
import { isEditor } from '../lib/server/session';
import { file } from '../lib/sorting/arrive';
import { drop, keep } from '../lib/store/sorting';
import { books } from '../lib/store/records';
import { Refused } from '../lib/write';

const field = (form: FormData, name: string) => String(form.get(name) ?? '').trim();

/** Checks who is asking and which book the answer goes to; returns the page to come back to. */
async function signedIn(form: FormData): Promise<string> {
  const book = field(form, 'book');
  if (!isBookName(book)) redirect('/');
  const here = safeBack(field(form, 'here'), href.sorting(book));
  if (!(await isEditor())) redirect(href.signIn(here));
  return here;
}

const aBook = async (name: string) => {
  if (!(await books()).some((b) => b.book === name)) throw new Refused([`"${name}" is not a book.`]);
  return name;
};

async function done(here: string, task: () => Promise<unknown>) {
  let mark: string | undefined;
  try {
    await task();
  } catch (error) {
    if (!(error instanceof Refused)) throw error;
    mark = await keepRefusal(SORTING_REFUSAL_COOKIE, error.reasons[0] ?? 'That could not be done.');
  }
  revalidatePath('/', 'layout');
  redirect(mark ? `${here.replace(/[?#].*$/, '')}?refused=${mark}` : here);
}

export async function addRule(form: FormData) {
  const here = await signedIn(form);
  const value = field(form, 'value').slice(0, 120);
  if (!value) redirect(here);
  await done(here, async () => {
    const rule: Rule = { id: randomUUID(), book: await aBook(field(form, 'to')), when: field(form, 'kind') === 'title' ? { titleHas: value } : { person: value } };
    await keep('rule', rule.id, rule);
  });
}

export async function removeRule(form: FormData) {
  const here = await signedIn(form);
  await done(here, () => drop('rule', field(form, 'rule')));
}

export async function fileMeeting(form: FormData) {
  const here = await signedIn(form);
  await done(here, async () => file(field(form, 'meeting'), await aBook(field(form, 'to')), 'editor', 'You chose it.'));
}

export async function moveMeetingTo(form: FormData) {
  await signedIn(form);
  // The page it was moved from is gone from that book, so the answer is the Sorting page, which shows where it went.
  await done(href.sorting(field(form, 'book')), async () => moveMeeting(await aBook(field(form, 'from')), await aBook(field(form, 'to')), field(form, 'meeting')));
}
