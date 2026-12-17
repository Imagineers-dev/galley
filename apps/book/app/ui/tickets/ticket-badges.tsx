// Badges for ticket status, type, priority, Jira key, and Jira sync state.
import { linkTarget } from '../../../lib/book/links';
import {
  PRIORITY_LABELS,
  STATUS_LABELS,
  TYPE_LABELS,
  type Ticket,
  type TicketPriority,
  type TicketStatus,
  type TicketType,
  ticketKey,
} from '../../../lib/book/ticket-types';
import { syncStateOf } from '../../../lib/book/tickets';
import { type Status, StatusPill } from '../parts/status';
import styles from './ticket-badges.module.css';

export function ticketStatusTone(status: TicketStatus): Status {
  switch (status) {
    case 'in-progress': return 'underway';
    case 'in-review': return 'waiting';
    case 'done': return 'done';
    case 'todo': return 'next';
    default: return 'plain';
  }
}

export function TicketKey({ number }: { number: number }) {
  return <span className={styles.code}>{ticketKey(number)}</span>;
}

export function TicketStatusBadge({ status, small = true }: { status: TicketStatus; small?: boolean }) {
  return (
    <StatusPill status={ticketStatusTone(status)} struck={status === 'cancelled'} small={small}>
      {STATUS_LABELS[status]}
    </StatusPill>
  );
}

export function TicketTypeBadge({ type }: { type: TicketType }) {
  const tone = type === 'bug' ? styles.bug : type === 'epic' ? styles.epic : type === 'story' ? styles.story : '';
  return <span className={`${styles.tag} ${tone}`}>{TYPE_LABELS[type]}</span>;
}

export function TicketPriorityBadge({ priority }: { priority: TicketPriority }) {
  const tone = priority === 'urgent' ? styles.urgent : priority === 'high' ? styles.high : '';
  return <span className={`${styles.tag} ${tone}`}>{PRIORITY_LABELS[priority]}</span>;
}

export function JiraKeyBadge({ ticket }: { ticket: Ticket }) {
  if (!ticket.jira?.key) return <span className={styles.unlinked}>No Jira key</span>;
  const target = ticket.jira.url ? linkTarget(ticket.jira.url) : null;
  if (target && !target.inside) {
    return (
      <a href={target.to} target="_blank" rel="noreferrer" className={styles.jira} title={`Open ${ticket.jira.key} on ${target.domain}`}>
        {ticket.jira.key} ↗
      </a>
    );
  }
  return <span className={styles.jira}>{ticket.jira.key}</span>;
}

export function SyncStateBadge({ ticket, small = true }: { ticket: Ticket; small?: boolean }) {
  const state = syncStateOf(ticket);
  if (state === 'needs-sync') {
    return <StatusPill status="waiting" small={small}>Needs Jira sync</StatusPill>;
  }
  if (state === 'synced') {
    return <StatusPill status="done" small={small}>Synced</StatusPill>;
  }
  return null;
}
