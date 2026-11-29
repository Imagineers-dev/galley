// The books. With one book there is nothing to choose, so it opens; with several, today's plan across them comes
// first, each book's open items under its name, then the books with what waits on you in each.
import { redirect } from 'next/navigation';
import { openOn } from '../lib/book/agenda';
import { dayNamed } from '../lib/book/format';
import { loadBook } from '../lib/load';
import { href } from '../lib/routes';
import { bookCounts } from '../lib/server/attention';
import { today } from '../lib/server/clock';
import { Card, CardTitle } from './ui/parts/card';
import { Item } from './ui/parts/list';
import { Section } from './ui/parts/section';
import { Flow, PageHead, Sheet } from './ui/parts/sheet';
import { StatusPill } from './ui/parts/status';
import { Empty, Meta, Row, TextLink } from './ui/parts/text';

export const dynamic = 'force-dynamic';

export default async function Books() {
  const books = await bookCounts();
  if (books.length === 1) redirect(href.book(books[0].book));
  // Every book is read on the same day: the one the editor is reading as of, or today.
  const asOf = books.length ? (await loadBook(books[0].book)).asOf : null;
  const plans = await Promise.all(books.map(async (b) => ({ ...b, toDo: openOn((await loadBook(b.book)).now, asOf ?? today()) })));
  const planned = plans.filter((p) => p.toDo.length);
  return (
    <main>
      <Sheet>
        <PageHead eyebrow="Galley" title="Your books" />
        {books.length === 0 && <Meta>No books yet. An agent starts one with the book_start tool.</Meta>}
        {books.length > 0 && (
          <Section title={asOf ? `Left to do on ${dayNamed(asOf)}` : 'Today'} lede={asOf ? 'As the books stood at the end of that day.' : 'What you mean to work on today, book by book.'}>
            {planned.length === 0 && <Empty>{asOf ? 'Nothing was left to do that day.' : 'Nothing planned for today yet. Open a book’s Today to plan it.'}</Empty>}
            {planned.map((p) => (
              <div key={p.book}>
                <Row><TextLink href={href.today(p.book)}>{p.title}</TextLink><Meta as="span">{p.toDo.length} to do</Meta></Row>
                {p.toDo.map((i) => <Item key={i.key}>{i.text}</Item>)}
              </div>
            ))}
          </Section>
        )}
        {books.length > 0 && (
          <Section title="Books">
            <Flow>
              {books.map((b) => (
                <Card key={b.book} href={href.book(b.book)}>
                  <Row><CardTitle>{b.title}</CardTitle>{b.waiting > 0 && <StatusPill status="waiting">{b.waiting} waiting on you</StatusPill>}</Row>
                </Card>
              ))}
            </Flow>
          </Section>
        )}
      </Sheet>
    </main>
  );
}
