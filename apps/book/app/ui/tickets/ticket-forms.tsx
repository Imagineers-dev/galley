// Server-rendered forms for creating tickets, changing status inline, and marking a ticket synced with Jira.
import {
  PRIORITY_LABELS,
  STATUS_LABELS,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  TICKET_TYPES,
  TYPE_LABELS,
  type TicketStatus,
  ticketKey,
} from '../../../lib/book/ticket-types';
import type { TicketEntry } from '../../../lib/book/tickets';
import { createTicketAction, markTicketSyncedAction, updateTicketAction } from '../../ticket-actions';
import { Button, Buttons } from '../parts/button';
import styles from './ticket-forms.module.css';

export type LinkOption = { id: string; label: string };

export function TicketCreateForm({
  book,
  here,
  parents,
  features,
  works,
  defaultParent,
  label = '+ New ticket',
  open = false,
}: {
  book: string;
  here: string;
  parents: TicketEntry[];
  features: LinkOption[];
  works: LinkOption[];
  defaultParent?: string;
  label?: string;
  open?: boolean;
}) {
  return (
    <details className={styles.disclosure} open={open}>
      <summary className={styles.summary}>{label}</summary>
      <form action={createTicketAction} className={styles.form}>
        <input type="hidden" name="book" value={book} />
        <input type="hidden" name="here" value={here} />
        {defaultParent && <input type="hidden" name="parent" value={defaultParent} />}
        <label className={styles.field}>
          <span className={styles.fieldLabel}>Title</span>
          <input name="title" required maxLength={200} placeholder="What needs to be done" className={styles.input} />
        </label>
        <div className={styles.row}>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Type</span>
            <select name="type" defaultValue="task" className={styles.select}>
              {TICKET_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABELS[t]}</option>)}
            </select>
          </label>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Priority</span>
            <select name="priority" defaultValue="medium" className={styles.select}>
              {TICKET_PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>)}
            </select>
          </label>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Status</span>
            <select name="status" defaultValue="todo" className={styles.select}>
              {TICKET_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
            </select>
          </label>
        </div>
        <div className={styles.row}>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Jira key (optional)</span>
            <input name="jiraKey" maxLength={40} placeholder="PROJ-123" className={styles.input} />
          </label>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Jira URL (optional)</span>
            <input name="jiraUrl" type="url" placeholder="https://your-org.atlassian.net/browse/PROJ-123" className={styles.input} />
          </label>
        </div>
        {!defaultParent && (parents.length > 0 || features.length > 0 || works.length > 0) && (
          <div className={styles.row}>
            {parents.length > 0 && (
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Parent ticket</span>
                <select name="parent" defaultValue="" className={styles.select}>
                  <option value="">None</option>
                  {parents.map((p) => (
                    <option key={p.id} value={p.id}>{ticketKey(p.body.number)} — {p.body.title}</option>
                  ))}
                </select>
              </label>
            )}
            {features.length > 0 && (
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Feature</span>
                <select name="feature" defaultValue="" className={styles.select}>
                  <option value="">None</option>
                  {features.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
                </select>
              </label>
            )}
            {works.length > 0 && (
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Work</span>
                <select name="work" defaultValue="" className={styles.select}>
                  <option value="">None</option>
                  {works.map((w) => <option key={w.id} value={w.id}>{w.label}</option>)}
                </select>
              </label>
            )}
          </div>
        )}
        <label className={styles.field}>
          <span className={styles.fieldLabel}>Description (optional)</span>
          <textarea name="description" placeholder="Context, acceptance notes, or links" className={styles.textarea} />
        </label>
        <label className={styles.check}>
          <input type="checkbox" name="synced" value="yes" />
          Already matches Jira
        </label>
        <Buttons>
          <Button kind="main">Create ticket</Button>
        </Buttons>
      </form>
    </details>
  );
}

/** Compact inline status switcher for list rows and board cards. */
export function QuickStatusForm({ book, here, ticketId, status }: { book: string; here: string; ticketId: string; status: TicketStatus }) {
  return (
    <form action={updateTicketAction} className={styles.inlineForm}>
      <input type="hidden" name="book" value={book} />
      <input type="hidden" name="here" value={here} />
      <input type="hidden" name="ticket" value={ticketId} />
      <select name="status" defaultValue={status} aria-label="Ticket status" className={styles.compactSelect}>
        {TICKET_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
      </select>
      <Button kind="small">Set</Button>
    </form>
  );
}

/** One-click button to confirm Jira now matches Galley. */
export function MarkSyncedButton({ book, here, ticketId }: { book: string; here: string; ticketId: string }) {
  return (
    <form action={markTicketSyncedAction} className={styles.inlineForm}>
      <input type="hidden" name="book" value={book} />
      <input type="hidden" name="here" value={here} />
      <input type="hidden" name="ticket" value={ticketId} />
      <Button kind="small">Mark synced</Button>
    </form>
  );
}
