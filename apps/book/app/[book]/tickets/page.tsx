// Tickets in one book: lightweight task tracking with 1:1 Jira tracing, Lanes (default) and Top-down views,
// and filters for what needs a Jira update.
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  TICKET_TYPES,
  TYPE_LABELS,
  type TicketSyncState,
  type TicketType,
} from '../../../lib/book/ticket-types';
import { filterTickets, ticketCounts, ticketsOf } from '../../../lib/book/tickets';
import type { Work } from '../../../lib/book/types';
import { entries, featureTree } from '../../../lib/book/views';
import { loadBook } from '../../../lib/load';
import { href } from '../../../lib/routes';
import { refusalOf } from '../../../lib/server/refusal';
import { isEditor } from '../../../lib/server/session';
import { TICKET_REFUSAL_COOKIE } from '../../ticket-actions';
import { Frame } from '../../ui/frame';
import { Problem } from '../../ui/parts/notice';
import { PageHead, Sheet } from '../../ui/parts/sheet';
import { TicketBoard } from '../../ui/tickets/ticket-board';
import { type LinkOption, TicketCreateForm } from '../../ui/tickets/ticket-forms';
import { TicketList } from '../../ui/tickets/ticket-list';
import styles from './tickets.module.css';

export const dynamic = 'force-dynamic';

type Query = { view?: string; sync?: string; type?: string; feature?: string; err?: string };

const SYNC_FILTERS: { value?: TicketSyncState; label: string }[] = [
  { label: 'All' },
  { value: 'needs-sync', label: 'Needs Jira sync' },
  { value: 'unlinked', label: 'No Jira key' },
  { value: 'synced', label: 'Synced' },
];

function flattenFeatures(nodes: ReturnType<typeof featureTree>, prefix = ''): LinkOption[] {
  const out: LinkOption[] = [];
  for (const n of nodes) {
    const label = prefix ? `${prefix} / ${n.body.title}` : n.body.title;
    out.push({ id: n.id, label });
    out.push(...flattenFeatures(n.children, label));
  }
  return out;
}

export default async function TicketsPage({
  params,
  searchParams,
}: {
  params: Promise<{ book: string }>;
  searchParams: Promise<Query>;
}) {
  const { book } = await params;
  const q = await searchParams;
  const { now, asOf } = await loadBook(book);
  const project = now.get('project');
  if (!project) notFound();

  const refused = await refusalOf(TICKET_REFUSAL_COOKIE, q.err);
  const editable = !asOf && (await isEditor());
  const view = q.view === 'list' ? 'list' : 'lanes';
  const sync = q.sync === 'needs-sync' || q.sync === 'unlinked' || q.sync === 'synced' ? q.sync : undefined;
  const type = (TICKET_TYPES as readonly string[]).includes(q.type ?? '') ? (q.type as TicketType) : undefined;
  const feature = q.feature || undefined;

  const all = ticketsOf(now);
  const counts = ticketCounts(now);
  const filtered = filterTickets(all, { sync, type, feature });
  const features = flattenFeatures(featureTree(now));
  const featureTitles = new Map(features.map((f) => [f.id, f.label]));
  const works: LinkOption[] = entries<Work>(now, 'work')
    .filter((w) => w.body.state !== 'done')
    .map((w) => ({ id: w.id, label: `${featureTitles.get(w.body.feature) ?? w.body.feature} — ${w.body.title}` }));

  const here = href.tickets(book, { view: view === 'list' ? 'list' : undefined, sync, type, feature });
  const linkWith = (patch: Partial<Query>) =>
    href.tickets(book, {
      view: patch.view !== undefined ? patch.view : view === 'list' ? 'list' : undefined,
      sync: patch.sync !== undefined ? patch.sync : sync,
      type: patch.type !== undefined ? patch.type : type,
      feature: patch.feature !== undefined ? patch.feature : feature,
    });

  const aside = (
    <div className={styles.summaryCard}>
      <span><strong className={styles.summaryStrong}>{counts.open}</strong> open of {counts.total}</span>
      <span><strong className={styles.summaryStrong}>{counts.needsSync}</strong> need Jira sync</span>
      <span><strong className={styles.summaryStrong}>{counts.unlinked}</strong> without a Jira key</span>
    </div>
  );

  return (
    <Frame book={book} now={now} trail={[{ label: 'Tickets' }]}>
      <Sheet>
        <PageHead
          eyebrow={`Tickets in ${String(project.body.title)}`}
          title="Tickets"
          lede="Track tasks, bugs, stories and epics in Galley with one-to-one Jira keys and sync status."
          aside={aside}
        />
        {refused && <Problem>{refused}</Problem>}

        <div className={styles.toolbar}>
          <div className={styles.pills} role="navigation" aria-label="Filter by Jira sync">
            {SYNC_FILTERS.map((f) => {
              const on = f.value === sync;
              const badge = f.value === 'needs-sync' && counts.needsSync > 0 ? ` (${counts.needsSync})` : '';
              return (
                <Link key={f.label} href={linkWith({ sync: f.value ?? '' })} className={`${styles.pill} ${on ? styles.active : ''}`}>
                  {f.label}{badge}
                </Link>
              );
            })}
          </div>
          <div className={styles.pills} role="navigation" aria-label="Filter by type and view">
            {TICKET_TYPES.map((t) => (
              <Link
                key={t}
                href={linkWith({ type: type === t ? '' : t })}
                className={`${styles.pill} ${type === t ? styles.active : ''}`}
              >
                {TYPE_LABELS[t]}
              </Link>
            ))}
            <Link href={linkWith({ view: '' })} className={`${styles.pill} ${view === 'lanes' ? styles.active : ''}`}>Lanes</Link>
            <Link href={linkWith({ view: 'list' })} className={`${styles.pill} ${view === 'list' ? styles.active : ''}`}>Top down</Link>
          </div>
        </div>

        {editable && (
          <div className={styles.createWrap}>
            <TicketCreateForm book={book} here={here} parents={all} features={features} works={works} />
          </div>
        )}

        {view === 'lanes' ? (
          <TicketBoard book={book} here={here} tickets={filtered} allTickets={all} editable={editable} />
        ) : (
          <TicketList book={book} here={here} tickets={filtered} allTickets={all} featureTitles={featureTitles} editable={editable} />
        )}
      </Sheet>
    </Frame>
  );
}
