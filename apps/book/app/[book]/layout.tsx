import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { openOn } from '../../lib/book/agenda';
import { assetsOn } from '../../lib/book/assets';
import { navCookie, openEntries, sectionKey } from '../../lib/book/nav-open';
import { sectionsOf } from '../../lib/book/sections';
import { featureTree } from '../../lib/book/views';
import { loadBook } from '../../lib/load';
import type { ReactNode } from 'react';
import { sortingCount } from '../../lib/server/arriving';
import { bookFrameOf } from '../../lib/server/book-frame';
import { today } from '../../lib/server/clock';
import { AppShell } from '../ui/shell/app-shell';
import { LiveRefresh } from '../ui/shell/live-refresh';
import { Sidebar } from '../ui/shell/sidebar';

/**
 * Every page of a book: the book's one sidebar, drawn once here with what was left open, and the page in the rounded
 * panel beside it, kept current as the book changes.
 */
export default async function BookLayout({ params, children }: { params: Promise<{ book: string }>; children: ReactNode }) {
  const { book } = await params;
  const frame = await bookFrameOf(book);
  if (!frame.now.get('project')) notFound();
  const { asOf } = await loadBook(book);
  // At first, every section and the first chapter with entries are open; after that, what the reader left open.
  const first = featureTree(frame.now).find((n) => n.children.length > 0 || assetsOn(frame.now, n.id).length > 0)?.id;
  const open = openEntries((await cookies()).get(navCookie(book))?.value, first, ['product', ...sectionsOf(frame.now).map((s) => s.slug)].map(sectionKey));
  const sidebar = <Sidebar book={book} now={frame.now} books={frame.books} waiting={frame.waiting} disagreements={frame.stand.disagreements.length} open={open} toDo={openOn(frame.now, asOf ?? today()).length} sorting={await sortingCount()} />;
  return <AppShell sidebar={sidebar}><LiveRefresh book={book} past={!!asOf} />{children}</AppShell>;
}
