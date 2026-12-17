// Pure views over a book's tickets: listing, filtering, Jira sync state, hierarchy, and lookup.
import type { Ticket, TicketPriority, TicketStatus, TicketSyncState, TicketType } from './ticket-types';
import { LIST_STATUS_ORDER, TICKET_PRIORITIES, ticketId } from './ticket-types';
import type { Current, Entry } from './views';
import { entries, entry } from './views';

export type TicketEntry = Entry<Ticket>;

const PRIORITY_RANK = new Map<TicketPriority, number>(TICKET_PRIORITIES.map((p, i) => [p, i]));

/** Whether a ticket is still open (neither done nor cancelled). */
export const isOpenTicket = (t: Ticket) => t.status !== 'done' && t.status !== 'cancelled';

/** Whether a ticket has changed in Galley since its last confirmed Jira sync. */
export function syncStateOf(t: Ticket): TicketSyncState {
  if (!t.jira?.key) return 'unlinked';
  if (!t.jira.syncedAt) return 'needs-sync';
  return Date.parse(t.changedAt) > Date.parse(t.jira.syncedAt) ? 'needs-sync' : 'synced';
}

/** All ticket records in the book, including withdrawn ones (for number allocation and rules). */
export function allTicketRecords(now: Current): TicketEntry[] {
  return entries<Ticket>(now, 'ticket');
}

/** Active (non-withdrawn) tickets, ordered by priority then newest number first. */
export function ticketsOf(now: Current): TicketEntry[] {
  return allTicketRecords(now)
    .filter((t) => !t.body.withdrawn)
    .sort((a, b) => {
      const p = (PRIORITY_RANK.get(a.body.priority) ?? 9) - (PRIORITY_RANK.get(b.body.priority) ?? 9);
      return p !== 0 ? p : b.body.number - a.body.number;
    });
}

/** The next sequential ticket number for this book, never reusing a withdrawn ticket's number. */
export function nextTicketNumber(now: Current): number {
  let max = 0;
  for (const t of allTicketRecords(now)) {
    if (t.body.number > max) max = t.body.number;
  }
  return max + 1;
}

/** One active ticket by id (`ticket:<n>`). */
export function ticketById(now: Current, id: string): TicketEntry | undefined {
  const found = now.get(id);
  if (!found || found.kind !== 'ticket') return undefined;
  const item = entry<Ticket>(found);
  return item.body.withdrawn ? undefined : item;
}

/**
 * Resolves a human or agent ticket reference to an active ticket.
 * Precedence: exact `ticket:<n>` -> bare number `<n>` -> exact Jira key (case-insensitive) -> `T-<n>`.
 */
export function resolveTicket(now: Current, ref: string): TicketEntry | undefined {
  const trimmed = ref.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('ticket:')) return ticketById(now, trimmed);
  if (/^[1-9]\d*$/.test(trimmed)) return ticketById(now, ticketId(Number(trimmed)));
  const upper = trimmed.toUpperCase();
  const byJira = ticketsOf(now).find((t) => t.body.jira?.key.toUpperCase() === upper);
  if (byJira) return byJira;
  const local = /^T-([1-9]\d*)$/i.exec(trimmed);
  if (local) return ticketById(now, ticketId(Number(local[1])));
  return undefined;
}

/** Direct sub-tickets of a parent ticket, oldest number first. */
export function childrenOf(tickets: TicketEntry[], parentId: string): TicketEntry[] {
  return tickets.filter((t) => t.body.parent === parentId).sort((a, b) => a.body.number - b.body.number);
}

export type TicketFilter = {
  status?: TicketStatus;
  type?: TicketType;
  priority?: TicketPriority;
  sync?: TicketSyncState;
  feature?: string;
  work?: string;
  parent?: string;
  jiraKey?: string;
};

/** Filters a list of active tickets by any combination of criteria. */
export function filterTickets(tickets: TicketEntry[], filter: TicketFilter): TicketEntry[] {
  const jiraUpper = filter.jiraKey?.trim().toUpperCase();
  return tickets.filter(({ body: t }) => {
    if (filter.status && t.status !== filter.status) return false;
    if (filter.type && t.type !== filter.type) return false;
    if (filter.priority && t.priority !== filter.priority) return false;
    if (filter.sync && syncStateOf(t) !== filter.sync) return false;
    if (filter.feature && t.feature !== filter.feature) return false;
    if (filter.work && t.work !== filter.work) return false;
    if (filter.parent && t.parent !== filter.parent) return false;
    if (jiraUpper && t.jira?.key.toUpperCase() !== jiraUpper) return false;
    return true;
  });
}

/** Groups tickets by status in the requested order. */
export function groupTicketsByStatus(
  tickets: TicketEntry[],
  order: readonly TicketStatus[] = LIST_STATUS_ORDER,
): { status: TicketStatus; items: TicketEntry[] }[] {
  return order.map((status) => ({ status, items: tickets.filter((t) => t.body.status === status) }));
}

/** Summary counts for the sidebar badge and page header. */
export function ticketCounts(now: Current): { total: number; open: number; needsSync: number; unlinked: number } {
  const active = ticketsOf(now);
  let open = 0;
  let needsSync = 0;
  let unlinked = 0;
  for (const { body } of active) {
    if (isOpenTicket(body)) open += 1;
    const s = syncStateOf(body);
    if (s === 'needs-sync') needsSync += 1;
    else if (s === 'unlinked') unlinked += 1;
  }
  return { total: active.length, open, needsSync, unlinked };
}
