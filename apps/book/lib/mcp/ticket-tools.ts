// Tickets in a book, for agents: list tickets (including which ones need a Jira update), create tasks/bugs/stories/epics,
// update status or Jira links, and mark tickets synced with Jira.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import {
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  TICKET_TYPES,
  type Ticket,
  ticketKey,
} from '../book/ticket-types';
import {
  filterTickets,
  resolveTicket,
  syncStateOf,
  ticketCounts,
  ticketsOf,
  type TicketEntry,
} from '../book/tickets';
import { createTicket, updateTicket, withdrawTicket } from '../tickets';
import { load } from './add';
import { as, book, run } from './run';

const statusEnum = z.enum(TICKET_STATUSES);
const typeEnum = z.enum(TICKET_TYPES);
const priorityEnum = z.enum(TICKET_PRIORITIES);
const syncEnum = z.enum(['unlinked', 'needs-sync', 'synced']);

function summaryOf(entry: TicketEntry) {
  const t = entry.body;
  return {
    id: entry.id,
    key: ticketKey(t.number),
    title: t.title,
    ...(t.description ? { description: t.description } : {}),
    status: t.status,
    type: t.type,
    priority: t.priority,
    ...(t.parent ? { parent: t.parent } : {}),
    ...(t.feature ? { feature: t.feature } : {}),
    ...(t.work ? { work: t.work } : {}),
    ...(t.jira ? { jira: t.jira } : {}),
    syncState: syncStateOf(t),
    changedAt: t.changedAt,
    by: entry.by,
  };
}

export function registerTicketTools(server: McpServer) {
  server.registerTool('book_tickets', {
    description:
      'List tickets in a book for one-to-one Jira tracing. Filter by status, type, priority, Jira sync state (needs-sync, unlinked, synced), feature, work, parent ticket, or Jira key.',
    inputSchema: {
      book,
      status: statusEnum.optional(),
      type: typeEnum.optional(),
      priority: priorityEnum.optional(),
      sync: syncEnum.optional().describe('Filter by Jira sync state: needs-sync, unlinked, or synced'),
      feature: z.string().optional().describe('Linked feature id (feature:...)'),
      work: z.string().optional().describe('Linked work id (work:...)'),
      parent: z.string().optional().describe('Parent ticket ref (ticket:1, T-1, 1, or Jira key)'),
      jiraKey: z.string().optional().describe('Match a specific Jira key, e.g. PROJ-123'),
    },
  }, ({ book: n, status, type, priority, sync, feature, work, parent, jiraKey }) =>
    run(async () => {
      const now = await load(n);
      const parentId = parent ? resolveTicket(now, parent)?.id ?? '__none__' : undefined;
      const items = filterTickets(ticketsOf(now), {
        status,
        type,
        priority,
        sync,
        feature,
        work,
        parent: parentId,
        jiraKey,
      });
      return { counts: ticketCounts(now), tickets: items.map(summaryOf) };
    }),
  );

  server.registerTool('book_ticket_create', {
    description:
      'Create a ticket in a book (epic, story, task, or bug) with optional parent ticket, linked feature/work, and 1:1 Jira key and URL. Set synced: true if it already matches Jira.',
    inputSchema: {
      book,
      title: z.string().describe('One-line ticket title'),
      description: z.string().optional().describe('Markdown or plain-text description'),
      status: statusEnum.optional().describe('Defaults to todo'),
      type: typeEnum.optional().describe('epic, story, task, or bug; defaults to task'),
      priority: priorityEnum.optional().describe('urgent, high, medium, or low; defaults to medium'),
      parent: z.string().optional().describe('Parent ticket ref (ticket:1, T-1, 1, or Jira key)'),
      feature: z.string().optional().describe('Optional linked feature id (feature:...)'),
      work: z.string().optional().describe('Optional linked work id (work:...)'),
      jiraKey: z.string().optional().describe('External Jira key, e.g. PROJ-123'),
      jiraUrl: z.string().optional().describe('External Jira http(s) URL'),
      synced: z.boolean().optional().describe('True if the ticket already matches Jira at creation'),
    },
  }, ({ book: n, ...input }, x) =>
    run(async () => {
      const record = await createTicket(n, as(x, n), input);
      const body = record.body as Ticket;
      return { id: record.id, key: ticketKey(body.number), syncState: syncStateOf(body), ticket: body };
    }),
  );

  server.registerTool('book_ticket_update', {
    description:
      'Update a ticket by id (ticket:1), local key (T-1 or 1), or Jira key (PROJ-123). Pass fields to change, markSynced: true after updating Jira, unlinkJira: true to remove the Jira link, or withdraw with a one-line reason to remove the ticket.',
    inputSchema: {
      book,
      ticket: z.string().describe('Ticket id (ticket:1), local key (T-1 or 1), or Jira key (PROJ-123)'),
      title: z.string().optional(),
      description: z.string().nullable().optional().describe('Pass null to clear'),
      status: statusEnum.optional(),
      type: typeEnum.optional(),
      priority: priorityEnum.optional(),
      parent: z.string().nullable().optional().describe('Parent ticket ref, or null to clear'),
      feature: z.string().nullable().optional().describe('Linked feature id, or null to clear'),
      work: z.string().nullable().optional().describe('Linked work id, or null to clear'),
      jiraKey: z.string().optional().describe('Attach or change the 1:1 Jira key'),
      jiraUrl: z.string().nullable().optional().describe('Attach, change, or clear (null) the Jira URL'),
      unlinkJira: z.boolean().optional().describe('True to remove the Jira link'),
      markSynced: z.boolean().optional().describe('True after confirming Jira matches Galley'),
      withdraw: z.string().optional().describe('One-line reason to withdraw this ticket'),
    },
  }, ({ book: n, ticket, jiraKey, jiraUrl, unlinkJira, withdraw, ...rest }, x) =>
    run(async () => {
      const by = as(x, n);
      if (withdraw !== undefined) {
        const record = await withdrawTicket(n, by, ticket, withdraw);
        return { id: record.id, withdrawn: true };
      }
      const jira = unlinkJira
        ? null
        : jiraKey !== undefined || jiraUrl !== undefined
          ? { ...(jiraKey !== undefined ? { key: jiraKey } : {}), ...(jiraUrl !== undefined ? { url: jiraUrl } : {}) }
          : undefined;
      const record = await updateTicket(n, by, ticket, { ...rest, ...(jira !== undefined ? { jira } : {}) });
      const body = record.body as Ticket;
      return { id: record.id, key: ticketKey(body.number), syncState: syncStateOf(body), ticket: body };
    }),
  );
}
