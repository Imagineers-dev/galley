'use server';
// The editor's changes to their plan for a day: add, tick off, move to a later day, let go. Only on the book as it
// stands (never while reading an earlier day), and every redirect stays on this site (safeBack).
import { randomBytes } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { type AgendaChange, changeAgenda } from '../lib/agenda';
import { safeBack } from '../lib/book/links';
import { asOf } from '../lib/load';
import { href, isBookName } from '../lib/routes';
import { today } from '../lib/server/clock';
import { PLAN_REFUSAL_COOKIE } from '../lib/server/agenda';
import { isEditor } from '../lib/server/session';
import { Refused } from '../lib/write';

const field = (form: FormData, name: string) => String(form.get(name) ?? '').trim();

function changeOf(form: FormData): AgendaChange {
  const day = field(form, 'day');
  const key = field(form, 'key');
  switch (field(form, 'do')) {
    case 'add': return { do: 'add', day, text: field(form, 'text'), work: field(form, 'work') || undefined };
    case 'done': return { do: 'done', day, key, done: field(form, 'done') !== 'no' };
    case 'move': return { do: 'move', day, key, to: field(form, 'to') };
    default: return { do: 'let-go', day, key };
  }
}

export async function changePlan(form: FormData) {
  const book = field(form, 'book');
  if (!isBookName(book)) redirect('/');
  const here = safeBack(field(form, 'here'), href.today(book)).replace(/[?#].*$/, '');
  if (!(await isEditor())) redirect(href.signIn(here));
  if (await asOf()) redirect(here); // the plan is changed today, never in the past
  const change = changeOf(form);
  try {
    await changeAgenda(book, 'editor', today(), change);
  } catch (error) {
    if (!(error instanceof Refused)) throw error;
    // The reason travels in a short-lived cookie the page matches by a one-time mark, never in the address, so no
    // link can put words of its own on the page.
    const mark = randomBytes(8).toString('hex');
    (await cookies()).set(PLAN_REFUSAL_COOKIE, `${mark}|${error.reasons[0] ?? 'That could not be changed.'}`, { httpOnly: true, sameSite: 'strict', path: '/', maxAge: 120 });
    redirect(`${href.today(book)}?plan=${mark}`);
  }
  revalidatePath(`/${book}`, 'layout');
  revalidatePath('/');
  redirect(`${here}#day-${change.do === 'move' ? change.to : change.day}`);
}
