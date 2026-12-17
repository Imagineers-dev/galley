// Creating, updating, syncing, and withdrawing tickets, for the website and MCP alike.
// Every write runs inside the book's write queue so ticket numbers never collide and sync timestamps stay monotonic.
import type { Ticket, TicketJira, TicketPriority, TicketStatus, TicketType } from './book/ticket-types';
import { ticketId } from './book/ticket-types';
import { nextTicketNumber, resolveTicket } from './book/tickets';
import type { Current } from './book/views';
import { Refused, writeFrom } from './write';

export type CreateTicketInput = {
  title: string;
  description?: string;
  status?: TicketStatus;
  type?: TicketType;
  priority?: TicketPriority;
  parent?: string;
  feature?: string;
  work?: string;
  jiraKey?: string;
  jiraUrl?: string;
  /** Set true when creating a ticket that is already in sync with Jira. */
  synced?: boolean;
};

export type UpdateTicketInput = {
  title?: string;
  description?: string | null;
  status?: TicketStatus;
  type?: TicketType;
  priority?: TicketPriority;
  parent?: string | null;
  feature?: string | null;
  work?: string | null;
  /** Set to null to unlink Jira; pass key/url to attach or update the Jira link. */
  jira?: { key?: string; url?: string | null } | null;
  /** Confirm Galley and Jira are now in sync (stamps syncedAt & syncedStatus). */
  markSynced?: boolean;
};

const cleanLine = (s: string) => s.replace(/\s+/g, ' ').trim();
const cleanOpt = (s: string | undefined) => {
  const v = s?.trim();
  return v ? v : undefined;
};

/** Advances a timestamp strictly past any earlier changedAt/syncedAt on the ticket, avoiding same-ms ties. */
function nextTimestamp(old?: Ticket): string {
  const prevChanged = old ? Date.parse(old.changedAt) : 0;
  const prevSynced = old?.jira?.syncedAt ? Date.parse(old.jira.syncedAt) : 0;
  const floor = Math.max(prevChanged, prevSynced, 0);
  return new Date(Math.max(Date.now(), floor + 1)).toISOString();
}

/** Resolves an optional parent reference (`ticket:1`, `T-1`, `1`, or Jira key) to its canonical `ticket:<n>` id. */
function resolveParent(now: Current, ref: string | undefined): string | undefined {
  if (!ref?.trim()) return undefined;
  const found = resolveTicket(now, ref);
  if (!found) throw new Refused([`Parent ticket "${ref}" was not found in this book.`]);
  return found.id;
}

/** Creates a new ticket in the book with the next sequential number. */
export function createTicket(book: string, by: string, input: CreateTicketInput) {
  return writeFrom(book, (now) => {
    const num = nextTicketNumber(now);
    const ts = new Date().toISOString();
    const status: TicketStatus = input.status ?? 'todo';
    const jiraKey = cleanOpt(input.jiraKey);
    const jiraUrl = cleanOpt(input.jiraUrl);
    if (input.synced && !jiraKey) {
      throw new Refused(['A ticket needs a Jira key before it can be marked synced.']);
    }
    if (jiraUrl && !jiraKey) {
      throw new Refused(['Provide a Jira key along with the Jira URL.']);
    }
    const jira: TicketJira | undefined = jiraKey
      ? {
          key: jiraKey,
          ...(jiraUrl ? { url: jiraUrl } : {}),
          ...(input.synced ? { syncedAt: ts, syncedStatus: status } : {}),
        }
      : undefined;
    const parent = resolveParent(now, input.parent);
    const description = cleanOpt(input.description);
    const feature = cleanOpt(input.feature);
    const work = cleanOpt(input.work);
    const body: Ticket = {
      number: num,
      title: cleanLine(input.title),
      ...(description ? { description } : {}),
      status,
      type: input.type ?? 'task',
      priority: input.priority ?? 'medium',
      ...(parent ? { parent } : {}),
      ...(feature ? { feature } : {}),
      ...(work ? { work } : {}),
      ...(jira ? { jira } : {}),
      changedAt: ts,
    };
    return { id: ticketId(num), kind: 'ticket', by, replaces: null, body };
  });
}

function mergeJira(old: Ticket, input: UpdateTicketInput, nextStatus: TicketStatus, ts: string): { jira?: TicketJira; keyChanged: boolean } {
  if (input.jira === null) {
    if (input.markSynced) throw new Refused(['Cannot mark a ticket synced while unlinking its Jira key.']);
    return { jira: undefined, keyChanged: Boolean(old.jira) };
  }
  const nextKey = input.jira?.key !== undefined ? cleanOpt(input.jira.key) : old.jira?.key;
  const nextUrl = input.jira?.url === null ? undefined : input.jira?.url !== undefined ? cleanOpt(input.jira.url) : old.jira?.url;
  if (!nextKey) {
    if (nextUrl) throw new Refused(['Provide a Jira key along with the Jira URL.']);
    if (input.markSynced) throw new Refused(['A ticket needs a Jira key before it can be marked synced.']);
    return { jira: undefined, keyChanged: Boolean(old.jira) };
  }
  const keyChanged = (old.jira?.key ?? '').toUpperCase() !== nextKey.toUpperCase();
  const base: TicketJira = {
    key: nextKey,
    ...(nextUrl ? { url: nextUrl } : {}),
    ...(!keyChanged && old.jira?.syncedAt ? { syncedAt: old.jira.syncedAt } : {}),
    ...(!keyChanged && old.jira?.syncedStatus ? { syncedStatus: old.jira.syncedStatus } : {}),
  };
  if (input.markSynced) {
    return { jira: { ...base, syncedAt: ts, syncedStatus: nextStatus }, keyChanged };
  }
  return { jira: base, keyChanged };
}

/** Updates fields, status, Jira link, or sync marker on an existing active ticket. */
export function updateTicket(book: string, by: string, ref: string, input: UpdateTicketInput) {
  return writeFrom(book, (now) => {
    const found = resolveTicket(now, ref);
    if (!found) throw new Refused([`Ticket "${ref}" was not found in this book.`]);
    const old = found.body;
    const ts = nextTimestamp(old);

    const title = input.title !== undefined ? cleanLine(input.title) : old.title;
    const description = input.description === null ? undefined : input.description !== undefined ? cleanOpt(input.description) : old.description;
    const status = input.status ?? old.status;
    const type = input.type ?? old.type;
    const priority = input.priority ?? old.priority;
    const parent = input.parent === null ? undefined : input.parent !== undefined ? resolveParent(now, input.parent) : old.parent;
    const feature = input.feature === null ? undefined : input.feature !== undefined ? cleanOpt(input.feature) : old.feature;
    const work = input.work === null ? undefined : input.work !== undefined ? cleanOpt(input.work) : old.work;

    const contentChanged =
      title !== old.title ||
      description !== old.description ||
      status !== old.status ||
      type !== old.type ||
      priority !== old.priority ||
      parent !== old.parent ||
      feature !== old.feature ||
      work !== old.work;

    const { jira, keyChanged } = mergeJira(old, input, status, ts);
    const changedAt = contentChanged || (keyChanged && !input.markSynced) ? ts : old.changedAt;

    const body: Ticket = {
      number: old.number,
      title,
      ...(description ? { description } : {}),
      status,
      type,
      priority,
      ...(parent ? { parent } : {}),
      ...(feature ? { feature } : {}),
      ...(work ? { work } : {}),
      ...(jira ? { jira } : {}),
      changedAt,
    };
    return { id: found.id, kind: 'ticket', by, replaces: null, body };
  });
}

/** Withdraws an active ticket with a one-line reason; the store keeps its history. */
export function withdrawTicket(book: string, by: string, ref: string, reason: string) {
  return writeFrom(book, (now) => {
    const found = resolveTicket(now, ref);
    if (!found) throw new Refused([`Ticket "${ref}" was not found in this book.`]);
    const cleanReason = cleanLine(reason);
    if (!cleanReason) throw new Refused(['Say why this ticket is being withdrawn, in one line.']);
    return {
      id: found.id,
      kind: 'ticket',
      by,
      replaces: null,
      body: { ...found.body, withdrawn: { reason: cleanReason } },
    };
  });
}
