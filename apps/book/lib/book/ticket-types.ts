// Tickets in a book: lightweight task tracking with one-to-one Jira tracing, optional parent/sub-ticket hierarchy,
// and optional links to a feature or piece of work. No paper or approval gates.
import type { Withdrawn } from './types';

export const TICKET_STATUSES = ['backlog', 'todo', 'in-progress', 'in-review', 'done', 'cancelled'] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

/** The active columns shown on the Kanban board (cancelled stays in the list and detail views). */
export const BOARD_STATUSES: readonly TicketStatus[] = ['backlog', 'todo', 'in-progress', 'in-review', 'done'];

/** Order of status groups in the Linear-style list view: active work first. */
export const LIST_STATUS_ORDER: readonly TicketStatus[] = ['in-progress', 'in-review', 'todo', 'backlog', 'done', 'cancelled'];

export const TICKET_TYPES = ['epic', 'story', 'task', 'bug'] as const;
export type TicketType = (typeof TICKET_TYPES)[number];

export const TICKET_PRIORITIES = ['urgent', 'high', 'medium', 'low'] as const;
export type TicketPriority = (typeof TICKET_PRIORITIES)[number];

export type TicketSyncState = 'unlinked' | 'needs-sync' | 'synced';

export type TicketJira = {
  key: string;
  url?: string;
  /** ISO time when Galley and Jira were last confirmed in sync. */
  syncedAt?: string;
  /** The ticket status at the moment it was last confirmed in sync with Jira. */
  syncedStatus?: TicketStatus;
};

export type Ticket = {
  /** Book-local sequential number, immutable once created; matches `ticket:<number>`. */
  number: number;
  title: string;
  description?: string;
  status: TicketStatus;
  type: TicketType;
  priority: TicketPriority;
  /** Optional parent ticket id (`ticket:<number>`), e.g. an epic or story. */
  parent?: string;
  /** Optional Galley feature id (`feature:<slug>`). */
  feature?: string;
  /** Optional Galley work id (`work:<feature>/<slug>`). */
  work?: string;
  /** Optional one-to-one Jira tracing metadata. */
  jira?: TicketJira;
  /** ISO time of the last change to ticket fields or status (not bumped by marking synced). */
  changedAt: string;
  withdrawn?: Withdrawn;
};

export const MAX_TICKET_TITLE = 200;
export const MAX_TICKET_DESCRIPTION = 32 * 1024;
export const MAX_JIRA_KEY = 40;

export const STATUS_LABELS: Record<TicketStatus, string> = {
  backlog: 'Backlog',
  todo: 'To do',
  'in-progress': 'In progress',
  'in-review': 'In review',
  done: 'Done',
  cancelled: 'Cancelled',
};

export const TYPE_LABELS: Record<TicketType, string> = {
  epic: 'Epic',
  story: 'Story',
  task: 'Task',
  bug: 'Bug',
};

export const PRIORITY_LABELS: Record<TicketPriority, string> = {
  urgent: 'Urgent',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

export const ticketId = (num: number) => `ticket:${num}`;
export const ticketKey = (num: number) => `T-${num}`;
export const ticketNumberOf = (id: string): number | null => {
  const m = /^ticket:([1-9]\d*)$/.exec(id);
  return m ? Number(m[1]) : null;
};
