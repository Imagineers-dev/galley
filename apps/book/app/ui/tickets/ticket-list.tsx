// Linear-style grouped list of tickets, with inline status changes and one-click Jira sync confirmation.
import Link from 'next/link';
import { STATUS_LABELS, ticketKey } from '../../../lib/book/ticket-types';
import { childrenOf, groupTicketsByStatus, syncStateOf, type TicketEntry } from '../../../lib/book/tickets';
import { href } from '../../../lib/routes';
import { Label } from '../parts/section';
import { Empty } from '../parts/text';
import { JiraKeyBadge, SyncStateBadge, TicketKey, TicketPriorityBadge, TicketTypeBadge } from './ticket-badges';
import { MarkSyncedButton, QuickStatusForm } from './ticket-forms';
import styles from './ticket-list.module.css';

export function TicketList({
  book,
  here,
  tickets,
  allTickets,
  featureTitles,
  editable,
}: {
  book: string;
  here: string;
  tickets: TicketEntry[];
  allTickets: TicketEntry[];
  featureTitles: Map<string, string>;
  editable: boolean;
}) {
  if (!tickets.length) {
    return <Empty>No tickets match this view.</Empty>;
  }
  const byId = new Map(allTickets.map((t) => [t.id, t]));
  const groups = groupTicketsByStatus(tickets).filter((g) => g.items.length > 0);

  return (
    <div className={styles.groups}>
      {groups.map((group) => (
        <div key={group.status} className={styles.group}>
          <div className={styles.groupHead}>
            <Label as="h3" gap="none">{STATUS_LABELS[group.status]}</Label>
            <span className={styles.count}>{group.items.length}</span>
          </div>
          <div className={styles.rows}>
            {group.items.map((entry) => {
              const t = entry.body;
              const parent = t.parent ? byId.get(t.parent) : undefined;
              const subs = childrenOf(allTickets, entry.id);
              const featureTitle = t.feature ? featureTitles.get(t.feature) : undefined;
              const needsSync = syncStateOf(t) === 'needs-sync';
              return (
                <div key={entry.id} className={styles.row}>
                  <div className={styles.left}>
                    <TicketKey number={t.number} />
                    <TicketTypeBadge type={t.type} />
                    <TicketPriorityBadge priority={t.priority} />
                    <Link href={href.ticket(book, t.number)} className={styles.title}>{t.title}</Link>
                    {parent && (
                      <Link href={href.ticket(book, parent.body.number)} className={styles.meta}>
                        under {ticketKey(parent.body.number)}
                      </Link>
                    )}
                    {subs.length > 0 && (
                      <span className={styles.meta}>
                        {subs.filter((s) => s.body.status === 'done').length}/{subs.length} sub
                      </span>
                    )}
                    {t.feature && featureTitle && (
                      <Link href={href.feature(book, t.feature)} className={styles.meta}>{featureTitle}</Link>
                    )}
                  </div>
                  <div className={styles.right}>
                    <JiraKeyBadge ticket={t} />
                    <SyncStateBadge ticket={t} />
                    {editable && needsSync && <MarkSyncedButton book={book} here={here} ticketId={entry.id} />}
                    {editable && <QuickStatusForm book={book} here={here} ticketId={entry.id} status={t.status} />}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
