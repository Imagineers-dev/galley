// The one sidebar of a book, drawn once by the book's layout. It is given what it shows and reads nothing itself:
// the brand and day/night; the book you are in, as a switcher; Now (the overview, what waits on you, the work in
// motion, the diary); the product and each section beside it (Research, and any the book defines), as one tree that
// opens and closes at every depth, as it was left; and keeping watch (sorting meetings, production and the agents).
// Where you are is marked by the links.
import Link from 'next/link';
import type { Asset } from '../../../lib/book/asset-types';
import { assetsOn, documentsIn } from '../../../lib/book/assets';
import { type NamedFolder, namedFolders } from '../../../lib/book/folders';
import { folderKey, sectionKey } from '../../../lib/book/nav-open';
import { sectionsOf } from '../../../lib/book/sections';
import { formOf } from '../../../lib/book/asset-types';
import { deliversProduct } from '../../../lib/book/study';
import { ticketCounts } from '../../../lib/book/tickets';
import { type Current, type Entry, type FeatureNode, featureTree, readingList } from '../../../lib/book/views';
import { wordsOf } from '../../../lib/book/vocabulary';
import { href } from '../../../lib/routes';
import type { SortingCount } from '../../../lib/server/arriving';
import { Label } from '../parts/section';
import { type BookEntry, BookSwitcher } from './book-switcher';
import { BookIcon } from '../book-icon';
import { BrandMark } from './brand-mark';
import { Count } from './count';
import { NavItem } from './nav-item';
import navStyles from './nav-item.module.css';
import { NavIcon, NavLabel, WaitsDot } from './nav-parts';
import { NavSync } from './nav-sync';
import { type NavNode, NavTree } from './nav-tree';
import styles from './sidebar.module.css';
import { SidebarToggle } from './sidebar-toggle';
import { ThemeToggle } from './theme-toggle';

/** The features under which some paper waits on the editor. */
function waitingFeatures(now: Current): Set<string> {
  return new Set(readingList(now).filter((r) => r.state.status === 'waiting').map((r) => r.feature.id));
}

export function Sidebar({ book, now, books, waiting, disagreements, open, toDo, sorting = { forYou: 0, forAgent: 0 } }: {
  book: string; now: Current; books: BookEntry[]; waiting: number; disagreements: number; open: Set<string>; toDo: number; sorting?: SortingCount;
}) {
  const words = wordsOf(now);
  const waits = waitingFeatures(now);
  const tickets = ticketCounts(now);
  const holds = (n: FeatureNode): boolean => waits.has(n.id) || n.children.some(holds);
  // A feature, at any depth: the features under it, then its slides and documents.
  const feature = (n: FeatureNode): NavNode => ({
    key: n.id, label: n.body.title,
    row: (
      <NavItem to={href.feature(book, n.id)} match="within" kind={n.depth === 0 ? 'top' : 'plain'}>
        <BookIcon icon={n.body.icon} place="canvas" />
        <span className={styles.grow}>{n.body.title}</span>
        {holds(n) && <WaitsDot />}
      </NavItem>
    ),
    children: [...n.children.map(feature), ...assetsOn(now, n.id).map(document)],
  });
  // A slide deck or document, where it was filed; `also` is the folder it is the page of.
  const documentRow = (a: Entry<Asset>, also?: string) => (
    <NavItem to={href.asset(book, a.id)} also={also}>
      {a.body.icon ? <BookIcon icon={a.body.icon} place="canvas" /> : <NavIcon name={formOf(a.body) === 'slides' ? 'slides' : 'file'} />}
      <NavLabel>{a.body.title}</NavLabel>
    </NavItem>
  );
  const document = (a: Entry<Asset>): NavNode => ({ key: a.id, label: a.body.title, children: [], row: documentRow(a) });
  // A section's folder, at any depth, as its agent made it: the folders inside it, then the documents filed in it. Its
  // row is its own page when it has one.
  const folder = (section: string, docs: Entry<Asset>[]) => (f: NamedFolder): NavNode => {
    const to = href.section(book, section, { folder: f.path });
    return {
      key: folderKey(section, f.path), label: f.label,
      children: [...f.children.map(folder(section, docs)), ...docs.filter((d) => d.body.folder === f.path && d.id !== f.page?.id).map(document)],
      row: f.page ? documentRow(f.page, to) : <NavItem to={to}><NavIcon name="folder" /><NavLabel>{f.label}</NavLabel></NavItem>,
    };
  };
  const sections: NavNode[] = sectionsOf(now).map((s) => {
    const docs = documentsIn(now, s.slug);
    return {
      key: sectionKey(s.slug), label: s.title,
      children: [...namedFolders(docs).map(folder(s.slug, docs)), ...docs.filter((d) => !d.body.folder).map(document)],
      row: <NavItem to={href.section(book, s.slug)} kind="heading"><BookIcon icon={s.icon} place="canvas" /><Label as="h2" tone="canvas" gap="none">{s.title}</Label></NavItem>,
    };
  });
  const product: NavNode = {
    key: sectionKey('product'), label: words.features, children: featureTree(now).map(feature),
    row: <div className={styles.heading}><Label as="h2" tone="canvas" gap="none">{words.features}</Label></div>,
  };
  return (
    <aside className={styles.side} aria-label="The book">
      <div className={styles.brandRow}>
        <Link href={href.books()} className={styles.brand}><BrandMark /> Galley</Link>
        <ThemeToggle />
        <SidebarToggle place="canvas" />
      </div>
      <BookSwitcher book={book} books={books} />
      <nav className={styles.now} aria-label="Now">
        <div className={styles.heading}><Label tone="canvas" gap="none">Now</Label></div>
        <NavItem to={href.today(book)} kind="primary"><NavIcon name="today" /><NavLabel>Today</NavLabel><Count n={toDo} label="Still to do on today's plan" /></NavItem>
        <NavItem to={href.tickets(book)} match="within" kind="primary"><NavIcon name="tickets" /><NavLabel>Tickets</NavLabel>{tickets.needsSync > 0 ? <Count n={tickets.needsSync} tone="waiting" label="Tickets changed since last Jira sync" /> : <Count n={tickets.open} label="Open tickets" />}</NavItem>
        <NavItem to={href.book(book)} kind="primary"><NavIcon name="stand" /><NavLabel>Overview</NavLabel><Count n={disagreements} tone="event" label="Where the book and the world disagree" /></NavItem>
        <NavItem to={href.inbox(book)} kind="primary"><NavIcon name="inbox" /><NavLabel>Waiting on you</NavLabel><Count n={waiting} tone="waiting" /></NavItem>
        <NavItem to={href.inMotion(book)} kind="primary"><NavIcon name="motion" /><NavLabel>{words.inMotion}</NavLabel></NavItem>
        <NavItem to={href.diary(book)} kind="primary"><NavIcon name="diary" /><NavLabel>Diary</NavLabel></NavItem>
      </nav>
      <NavSync book={book}>
        {[product, ...sections].map((s) => (
          <section key={s.key} className={styles.section} aria-label={s.label}><NavTree nodes={[s]} open={open} /></section>
        ))}
      </NavSync>
      {deliversProduct(now) ? (
        <section className={`${styles.section} ${styles.quiet}`} aria-label="Keeping watch">
          <div className={styles.heading}><Label as="h2" tone="canvas" gap="none">Keeping watch</Label></div>
          <NavItem to={href.sorting(book)}><NavLabel>Sorting meetings</NavLabel><Count n={sorting.forAgent} label="Meetings that arrived and will be sorted in a few minutes" /><Count n={sorting.forYou} tone="waiting" label="Meetings waiting for you to choose their book" /></NavItem>
          <NavItem to={href.production(book)}>Production</NavItem>
          <NavItem to={href.agents(book)} match="within">The agents</NavItem>
          <a href={href.export(book)} download className={navStyles.item}>Export for agents</a>
        </section>
      ) : (
        <section className={`${styles.section} ${styles.quiet}`} aria-label="Book export">
          <a href={href.export(book)} download className={navStyles.item}>Export for agents</a>
        </section>
      )}
    </aside>
  );
}
