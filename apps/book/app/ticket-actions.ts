'use server';
// The editor's changes to tickets: create, update fields/status/Jira link, mark synced, or withdraw.
// Only on the book as it stands (never while reading an earlier day), and every redirect stays on this site.
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { safeBack } from '../lib/book/links';
import {
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  TICKET_TYPES,
  type TicketPriority,
  type TicketStatus,
  type TicketType,
} from '../lib/book/ticket-types';
import { asOf } from '../lib/load';
import { href, isBookName } from '../lib/routes';
import { keepRefusal } from '../lib/server/refusal';
import { isEditor } from '../lib/server/session';
import { createTicket, updateTicket, withdrawTicket } from '../lib/tickets';
import { Refused } from '../lib/write';

export const TICKET_REFUSAL_COOKIE = 'galley_ticket_refusal';

const field = (form: FormData, name: string) => String(form.get(name) ?? '').trim();
const isStatus = (v: string): v is TicketStatus => (TICKET_STATUSES as readonly string[]).includes(v);
const isType = (v: string): v is TicketType => (TICKET_TYPES as readonly string[]).includes(v);
const isPriority = (v: string): v is TicketPriority => (TICKET_PRIORITIES as readonly string[]).includes(v);

function withRefusal(back: string, mark: string): string {
  const url = new URL(back, 'http://galley.local');
  url.searchParams.set('err', mark);
  return `${url.pathname}${url.search}`;
}

async function guard(form: FormData): Promise<{ book: string; here: string }> {
  const book = field(form, 'book');
  if (!isBookName(book)) redirect('/');
  const here = safeBack(field(form, 'here'), href.tickets(book));
  if (!(await isEditor())) redirect(href.signIn(here));
  if (await asOf()) redirect(here);
  return { book, here };
}

async function runOrRefuse(book: string, here: string, fn: () => Promise<void>, next?: string) {
  try {
    await fn();
  } catch (error) {
    if (!(error instanceof Refused)) throw error;
    const mark = await keepRefusal(TICKET_REFUSAL_COOKIE, error.reasons[0] ?? 'That ticket could not be changed.');
    redirect(withRefusal(here, mark));
  }
  revalidatePath(`/${book}`, 'layout');
  redirect(next ?? here);
}

export async function createTicketAction(form: FormData) {
  const { book, here } = await guard(form);
  const status = field(form, 'status');
  const type = field(form, 'type');
  const priority = field(form, 'priority');
  await runOrRefuse(book, here, async () => {
    await createTicket(book, 'editor', {
      title: field(form, 'title'),
      description: field(form, 'description') || undefined,
      status: isStatus(status) ? status : 'todo',
      type: isType(type) ? type : 'task',
      priority: isPriority(priority) ? priority : 'medium',
      parent: field(form, 'parent') || undefined,
      feature: field(form, 'feature') || undefined,
      work: field(form, 'work') || undefined,
      jiraKey: field(form, 'jiraKey') || undefined,
      jiraUrl: field(form, 'jiraUrl') || undefined,
      synced: field(form, 'synced') === 'yes',
    });
  });
}

export async function updateTicketAction(form: FormData) {
  const { book, here } = await guard(form);
  const ticket = field(form, 'ticket');
  const status = field(form, 'status');
  const type = field(form, 'type');
  const priority = field(form, 'priority');
  const has = (name: string) => form.has(name);
  const nullable = (name: string) => {
    const v = field(form, name);
    return v ? v : null;
  };
  const unlinkJira = field(form, 'unlinkJira') === 'yes';
  const hasJira = has('jiraKey') || has('jiraUrl');
  const jira = unlinkJira
    ? null
    : hasJira
      ? {
          ...(has('jiraKey') ? { key: field(form, 'jiraKey') } : {}),
          ...(has('jiraUrl') ? { url: nullable('jiraUrl') } : {}),
        }
      : undefined;

  await runOrRefuse(book, here, async () => {
    await updateTicket(book, 'editor', ticket, {
      ...(has('title') ? { title: field(form, 'title') } : {}),
      ...(has('description') ? { description: nullable('description') } : {}),
      ...(isStatus(status) ? { status } : {}),
      ...(isType(type) ? { type } : {}),
      ...(isPriority(priority) ? { priority } : {}),
      ...(has('parent') ? { parent: nullable('parent') } : {}),
      ...(has('feature') ? { feature: nullable('feature') } : {}),
      ...(has('work') ? { work: nullable('work') } : {}),
      ...(jira !== undefined ? { jira } : {}),
      ...(field(form, 'markSynced') === 'yes' ? { markSynced: true } : {}),
    });
  });
}

export async function markTicketSyncedAction(form: FormData) {
  const { book, here } = await guard(form);
  const ticket = field(form, 'ticket');
  await runOrRefuse(book, here, async () => {
    await updateTicket(book, 'editor', ticket, { markSynced: true });
  });
}

export async function withdrawTicketAction(form: FormData) {
  const { book, here } = await guard(form);
  const ticket = field(form, 'ticket');
  const reason = field(form, 'reason');
  await runOrRefuse(
    book,
    here,
    async () => {
      await withdrawTicket(book, 'editor', ticket, reason);
    },
    href.tickets(book),
  );
}
