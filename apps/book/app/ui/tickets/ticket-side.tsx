// Right-hand side column for a ticket detail page: Jira tracing & sync, fields, and withdraw form.
import Link from 'next/link';
import {
  PRIORITY_LABELS,
  STATUS_LABELS,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  TICKET_TYPES,
  TYPE_LABELS,
  ticketKey,
} from '../../../lib/book/ticket-types';
import { syncStateOf, type TicketEntry } from '../../../lib/book/tickets';
import { href } from '../../../lib/routes';
import { markTicketSyncedAction, updateTicketAction, withdrawTicketAction } from '../../ticket-actions';
import { Button, Buttons } from '../parts/button';
import { Label } from '../parts/section';
import type { LinkOption } from './ticket-forms';
import styles from './ticket-side.module.css';

export function TicketSide({
  book,
  here,
  entry,
  parent,
  allTickets,
  features,
  works,
  editable,
}: {
  book: string;
  here: string;
  entry: TicketEntry;
  parent?: TicketEntry;
  allTickets: TicketEntry[];
  features: LinkOption[];
  works: LinkOption[];
  editable: boolean;
}) {
  const t = entry.body;
  const syncState = syncStateOf(t);

  return (
    <div className={styles.block}>
      <div className={styles.card}>
        <Label as="h2" gap="none" tone={syncState === 'needs-sync' ? 'waiting' : 'plain'}>Jira tracing</Label>
        <p className={styles.metaText}>
          {syncState === 'synced'
            ? `Synced with Jira (${t.jira?.syncedAt?.slice(0, 16).replace('T', ' ')} UTC).`
            : syncState === 'needs-sync'
              ? 'Changed in Galley since the last Jira update.'
              : 'Not linked to a Jira ticket yet.'}
        </p>
        {editable && syncState === 'needs-sync' && (
          <form action={markTicketSyncedAction}>
            <input type="hidden" name="book" value={book} />
            <input type="hidden" name="here" value={here} />
            <input type="hidden" name="ticket" value={entry.id} />
            <Buttons><Button kind="plain">Mark synced with Jira</Button></Buttons>
          </form>
        )}
        {editable && (
          <form action={updateTicketAction} className={styles.form}>
            <input type="hidden" name="book" value={book} />
            <input type="hidden" name="here" value={here} />
            <input type="hidden" name="ticket" value={entry.id} />
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Jira key</span>
              <input name="jiraKey" maxLength={40} defaultValue={t.jira?.key ?? ''} placeholder="PROJ-123" className={styles.input} />
            </label>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Jira URL</span>
              <input name="jiraUrl" type="url" defaultValue={t.jira?.url ?? ''} placeholder="https://your-org.atlassian.net/browse/PROJ-123" className={styles.input} />
            </label>
            <Buttons><Button kind="plain">Save Jira link</Button></Buttons>
          </form>
        )}
      </div>

      <div className={styles.card}>
        <Label as="h2" gap="none">Details</Label>
        {parent && (
          <p className={styles.metaText}>
            Parent: <Link href={href.ticket(book, parent.body.number)} className={styles.link}>{ticketKey(parent.body.number)} — {parent.body.title}</Link>
          </p>
        )}
        {t.feature && (
          <p className={styles.metaText}>
            Feature: <Link href={href.feature(book, t.feature)} className={styles.link}>{features.find((f) => f.id === t.feature)?.label ?? t.feature}</Link>
          </p>
        )}
        {t.work && (
          <p className={styles.metaText}>
            Work: <Link href={href.work(book, t.work)} className={styles.link}>{works.find((w) => w.id === t.work)?.label ?? t.work}</Link>
          </p>
        )}
        {editable && (
          <form action={updateTicketAction} className={styles.form}>
            <input type="hidden" name="book" value={book} />
            <input type="hidden" name="here" value={here} />
            <input type="hidden" name="ticket" value={entry.id} />
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Status</span>
              <select name="status" defaultValue={t.status} className={styles.select}>
                {TICKET_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
              </select>
            </label>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Type</span>
              <select name="type" defaultValue={t.type} className={styles.select}>
                {TICKET_TYPES.map((k) => <option key={k} value={k}>{TYPE_LABELS[k]}</option>)}
              </select>
            </label>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Priority</span>
              <select name="priority" defaultValue={t.priority} className={styles.select}>
                {TICKET_PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>)}
              </select>
            </label>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Parent ticket</span>
              <select name="parent" defaultValue={t.parent ?? ''} className={styles.select}>
                <option value="">None</option>
                {allTickets.filter((o) => o.id !== entry.id).map((o) => (
                  <option key={o.id} value={o.id}>{ticketKey(o.body.number)} — {o.body.title}</option>
                ))}
              </select>
            </label>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Feature</span>
              <select name="feature" defaultValue={t.feature ?? ''} className={styles.select}>
                <option value="">None</option>
                {features.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
              </select>
            </label>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Work</span>
              <select name="work" defaultValue={t.work ?? ''} className={styles.select}>
                <option value="">None</option>
                {works.map((w) => <option key={w.id} value={w.id}>{w.label}</option>)}
              </select>
            </label>
            <Buttons><Button kind="plain">Update details</Button></Buttons>
          </form>
        )}
      </div>

      {editable && (
        <div className={styles.card}>
          <Label as="h2" gap="none">Withdraw</Label>
          <form action={withdrawTicketAction} className={styles.form}>
            <input type="hidden" name="book" value={book} />
            <input type="hidden" name="here" value={here} />
            <input type="hidden" name="ticket" value={entry.id} />
            <input name="reason" required maxLength={300} placeholder="Why withdraw this ticket?" className={styles.input} />
            <Buttons><Button kind="quiet">Withdraw ticket</Button></Buttons>
          </form>
        </div>
      )}
    </div>
  );
}
