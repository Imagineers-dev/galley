// Sorting meetings into books: the same for every book, reached from any of them. What waits for the editor (with a
// one-tap choice of book), what waits for the sorting agent, the editor's rules, and where recent meetings went and why.
import { loadBook } from '../../../lib/load';
import { href } from '../../../lib/routes';
import { SORTING_REFUSAL_COOKIE, sortingView } from '../../../lib/server/arriving';
import { refusalOf } from '../../../lib/server/refusal';
import { isEditor } from '../../../lib/server/session';
import { books as allBooks } from '../../../lib/store/records';
import { Frame } from '../../ui/frame';
import { Item } from '../../ui/parts/list';
import { Problem } from '../../ui/parts/notice';
import { Section } from '../../ui/parts/section';
import { PageHead, Sheet, Split } from '../../ui/parts/sheet';
import { Meta } from '../../ui/parts/text';
import { HexState } from '../../ui/sorting/hex-state';
import { FinishMove } from '../../ui/sorting/move-form';
import { Rules } from '../../ui/sorting/rules';
import { ForAgent, ForYou } from '../../ui/sorting/waiting';

export const dynamic = 'force-dynamic';

const BY = { rule: 'by your rule', agent: 'by the sorting agent', editor: 'by you', resent: 'as before' } as const;

export default async function SortingPage({ params, searchParams }: { params: Promise<{ book: string }>; searchParams: Promise<{ refused?: string }> }) {
  const { book } = await params;
  const refused = await refusalOf(SORTING_REFUSAL_COOKIE, (await searchParams).refused);
  const { now } = await loadBook(book);
  const view = await sortingView();
  const books = await allBooks();
  const editor = await isEditor();
  const here = href.sorting(book);
  const title = (b: string) => books.find((x) => x.book === b)?.title ?? b;

  const main = (
    <>
      {refused && <Problem>{refused}</Problem>}
      <HexState />
      {!view.forYou.length && !view.forAgent.length && <Meta>Nothing waits to be sorted.</Meta>}
      <ForYou book={book} here={here} meetings={view.forYou} books={books} editor={editor} />
      <ForAgent book={book} here={here} meetings={view.forAgent} books={books} editor={editor} stale={view.stale} />
      {view.unfinished.length > 0 && (
        <Section title="Moves that stopped part way" tone="waiting">
          {view.unfinished.map((m) => (
            <Item key={m.id} side={editor ? <FinishMove book={book} move={m.body} /> : undefined}>A meeting from {title(m.body.from)} to {title(m.body.to)}</Item>
          ))}
        </Section>
      )}
      <Section title="Where recent meetings went">
        {view.placed.length ? view.placed.map((p) => (
          <Item key={p.id} note={p.body.why}>{p.body.title}: {title(p.body.book)}, {BY[p.body.by]}</Item>
        )) : <Meta>No meeting has arrived yet. Record one in Hex; it comes here when you stop.</Meta>}
      </Section>
    </>
  );
  return (
    <Frame book={book} now={now} trail={[{ label: 'Sorting meetings' }]}>
      <Sheet>
        <PageHead eyebrow="Meetings" title="Sorting meetings" lede="Each meeting from Hex goes to the book it was about: by your rules first, then by the sorting agent, and by you when it is not sure." />
        <Split main={main} side={editor ? <Rules book={book} here={here} rules={view.rules} books={books} /> : undefined} sideLabel="Your rules" />
      </Sheet>
    </Frame>
  );
}
