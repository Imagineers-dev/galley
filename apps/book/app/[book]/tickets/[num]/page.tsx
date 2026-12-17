// One ticket's detail page: description, sub-tickets, edit form, and one-to-one Jira sync panel.
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ticketId, ticketKey } from '../../../../lib/book/ticket-types';
import { childrenOf, ticketById, ticketsOf } from '../../../../lib/book/tickets';
import type { Work } from '../../../../lib/book/types';
import { entries, featureTree } from '../../../../lib/book/views';
import { loadBook } from '../../../../lib/load';
import { href } from '../../../../lib/routes';
import { refusalOf } from '../../../../lib/server/refusal';
import { isEditor } from '../../../../lib/server/session';
import { TICKET_REFUSAL_COOKIE, updateTicketAction } from '../../../ticket-actions';
import { Frame } from '../../../ui/frame';
import { Button, Buttons } from '../../../ui/parts/button';
import { Problem } from '../../../ui/parts/notice';
import { Prose } from '../../../ui/parts/prose';
import { Section } from '../../../ui/parts/section';
import { PageHead, Sheet, Split } from '../../../ui/parts/sheet';
import { Empty } from '../../../ui/parts/text';
import {
  JiraKeyBadge,
  SyncStateBadge,
  TicketKey,
  TicketPriorityBadge,
  TicketStatusBadge,
  TicketTypeBadge,
} from '../../../ui/tickets/ticket-badges';
import { type LinkOption, TicketCreateForm } from '../../../ui/tickets/ticket-forms';
import { TicketSide } from '../../../ui/tickets/ticket-side';
import styles from './ticket-detail.module.css';

export const dynamic = 'force-dynamic';

function flattenFeatures(nodes: ReturnType<typeof featureTree>, prefix = ''): LinkOption[] {
  const out: LinkOption[] = [];
  for (const n of nodes) {
    const label = prefix ? `${prefix} / ${n.body.title}` : n.body.title;
    out.push({ id: n.id, label });
    out.push(...flattenFeatures(n.children, label));
  }
  return out;
}

export default async function TicketDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ book: string; num: string }>;
  searchParams: Promise<{ err?: string }>;
}) {
  const { book, num } = await params;
  if (!/^[1-9]\d*$/.test(num)) notFound();
  const { now, asOf } = await loadBook(book);
  if (!now.get('project')) notFound();

  const entry = ticketById(now, ticketId(Number(num)));
  if (!entry) notFound();
  const t = entry.body;
  const refused = await refusalOf(TICKET_REFUSAL_COOKIE, (await searchParams).err);
  const editable = !asOf && (await isEditor());
  const here = href.ticket(book, t.number);

  const all = ticketsOf(now);
  const subs = childrenOf(all, entry.id);
  const parent = t.parent ? ticketById(now, t.parent) : undefined;
  const features = flattenFeatures(featureTree(now));
  const featureTitles = new Map(features.map((f) => [f.id, f.label]));
  const works: LinkOption[] = entries<Work>(now, 'work').map((w) => ({
    id: w.id,
    label: `${featureTitles.get(w.body.feature) ?? w.body.feature} — ${w.body.title}`,
  }));

  const main = (
    <div className={styles.block}>
      <div className={styles.badges}>
        <TicketStatusBadge status={t.status} small={false} />
        <TicketTypeBadge type={t.type} />
        <TicketPriorityBadge priority={t.priority} />
        <JiraKeyBadge ticket={t} />
        <SyncStateBadge ticket={t} small={false} />
      </div>

      {t.description ? <Prose text={t.description} /> : <Empty>No description yet.</Empty>}

      {editable && (
        <Section title="Edit title and description">
          <form action={updateTicketAction} className={styles.form}>
            <input type="hidden" name="book" value={book} />
            <input type="hidden" name="here" value={here} />
            <input type="hidden" name="ticket" value={entry.id} />
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Title</span>
              <input name="title" required maxLength={200} defaultValue={t.title} className={styles.input} />
            </label>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Description</span>
              <textarea name="description" defaultValue={t.description ?? ''} className={styles.textarea} />
            </label>
            <Buttons><Button kind="main">Save changes</Button></Buttons>
          </form>
        </Section>
      )}

      <Section title={`Sub-tickets (${subs.length})`}>
        {subs.length > 0 ? (
          <div className={styles.subList}>
            {subs.map((sub) => (
              <div key={sub.id} className={styles.subRow}>
                <div className={styles.subLeft}>
                  <TicketKey number={sub.body.number} />
                  <TicketStatusBadge status={sub.body.status} />
                  <Link href={href.ticket(book, sub.body.number)} className={styles.subLink}>{sub.body.title}</Link>
                </div>
                <JiraKeyBadge ticket={sub.body} />
              </div>
            ))}
          </div>
        ) : (
          <Empty>No sub-tickets under {ticketKey(t.number)}.</Empty>
        )}
        {editable && (
          <TicketCreateForm book={book} here={here} parents={all} features={features} works={works} defaultParent={entry.id} label="+ Add sub-ticket" />
        )}
      </Section>
    </div>
  );

  const side = (
    <TicketSide
      book={book}
      here={here}
      entry={entry}
      parent={parent}
      allTickets={all}
      features={features}
      works={works}
      editable={editable}
    />
  );

  return (
    <Frame book={book} now={now} trail={[{ label: 'Tickets', to: href.tickets(book) }, { label: ticketKey(t.number) }]}>
      <Sheet>
        <PageHead eyebrow={ticketKey(t.number)} title={t.title} />
        {refused && <Problem>{refused}</Problem>}
        <Split main={main} side={side} sideLabel="Ticket details and Jira sync" />
      </Sheet>
    </Frame>
  );
}
