// Kanban board view of tickets, grouped into active status columns with inline move and Jira sync actions.
import Link from 'next/link';
import { BOARD_STATUSES, STATUS_LABELS, ticketKey } from '../../../lib/book/ticket-types';
import { childrenOf, groupTicketsByStatus, syncStateOf, type TicketEntry } from '../../../lib/book/tickets';
import { href } from '../../../lib/routes';
import { Label } from '../parts/section';
import { JiraKeyBadge, SyncStateBadge, TicketKey, TicketPriorityBadge, TicketTypeBadge } from './ticket-badges';
import { MarkSyncedButton, QuickStatusForm } from './ticket-forms';
import styles from './ticket-board.module.css';

export function TicketBoard({
  book,
  here,
  tickets,
  allTickets,
  editable,
}: {
  book: string;
  here: string;
  tickets: TicketEntry[];
  allTickets: TicketEntry[];
  editable: boolean;
}) {
  const byId = new Map(allTickets.map((t) => [t.id, t]));
  const columns = groupTicketsByStatus(tickets, BOARD_STATUSES);

  return (
    <div className={styles.board}>
      {columns.map((col) => (
        <section key={col.status} className={styles.column} aria-label={STATUS_LABELS[col.status]}>
          <div className={styles.colHead}>
            <Label as="h3" gap="none">{STATUS_LABELS[col.status]}</Label>
            <span className={styles.count}>{col.items.length}</span>
          </div>
          {col.items.length === 0 && <p className={styles.empty}>No tickets</p>}
          {col.items.map((entry) => {
            const t = entry.body;
            const parent = t.parent ? byId.get(t.parent) : undefined;
            const subs = childrenOf(allTickets, entry.id);
            const needsSync = syncStateOf(t) === 'needs-sync';
            return (
              <article key={entry.id} className={styles.card}>
                <div className={styles.top}>
                  <TicketKey number={t.number} />
                  <TicketTypeBadge type={t.type} />
                  <TicketPriorityBadge priority={t.priority} />
                </div>
                <Link href={href.ticket(book, t.number)} className={styles.title}>{t.title}</Link>
                <div className={styles.metaRow}>
                  <JiraKeyBadge ticket={t} />
                  <SyncStateBadge ticket={t} />
                </div>
                {(parent || subs.length > 0) && (
                  <div className={styles.metaRow}>
                    {parent && <span className={styles.meta}>under {ticketKey(parent.body.number)}</span>}
                    {subs.length > 0 && (
                      <span className={styles.meta}>
                        {subs.filter((s) => s.body.status === 'done').length}/{subs.length} sub-tickets
                      </span>
                    )}
                  </div>
                )}
                {editable && (
                  <div className={styles.actions}>
                    <QuickStatusForm book={book} here={here} ticketId={entry.id} status={t.status} />
                    {needsSync && <MarkSyncedButton book={book} here={here} ticketId={entry.id} />}
                  </div>
                )}
              </article>
            );
          })}
        </section>
      ))}
    </div>
  );
}
