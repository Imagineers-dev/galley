// The meetings waiting in Arriving, each with a one-tap choice of book. Those waiting for the editor say why (the rules
// disagree, or the agent was unsure, with its guesses); those waiting for the sorting agent can be filed now too, and
// say so plainly when the agent has not run for a day.
import { dayLong } from '../../../lib/book/format';
import type { Waiting as Meeting } from '../../../lib/sorting/arrive';
import type { SortingRow } from '../../../lib/store/sorting';
import { fileMeeting } from '../../sorting-actions';
import form from '../asset/attach-form.module.css';
import { Button } from '../parts/button';
import { Card, CardTitle } from '../parts/card';
import { Section } from '../parts/section';
import { Meta } from '../parts/text';
import { BookChoice } from './book-choice';

type Books = { book: string; title: string }[];

function why(m: Meeting, books: Books): string | null {
  const title = (b: string) => books.find((x) => x.book === b)?.title ?? b;
  if (m.conflict) return `Your rules disagree: ${m.conflict.map(title).join(' or ')}.`;
  if (m.guesses) return `The agent was not sure. ${m.guesses.map((g) => `${title(g.book)}? ${g.why}`).join(' ')}`;
  return null;
}

function MeetingCard({ book, here, row, books, editor }: { book: string; here: string; row: SortingRow<Meeting>; books: Books; editor: boolean }) {
  const m = row.body;
  const reason = why(m, books);
  return (
    <Card tone={reason ? 'waiting' : 'plain'}>
      <CardTitle>{m.title}</CardTitle>
      <Meta>{dayLong(m.startedAt.slice(0, 10))}{m.people?.length ? ` · with ${m.people.join(', ')}` : ''}</Meta>
      {m.summary && <p>{m.summary}</p>}
      {reason && <Meta>{reason}</Meta>}
      {editor && (
        <form className={form.form} action={fileMeeting}>
          <input type="hidden" name="book" value={book} /><input type="hidden" name="here" value={here} /><input type="hidden" name="meeting" value={row.id} />
          <BookChoice books={books} first={m.guesses?.[0]?.book ?? m.conflict?.[0] ?? book} />
          <div className={form.actions}><Button kind="small">File it there</Button></div>
        </form>
      )}
    </Card>
  );
}

type ListProps = { book: string; here: string; meetings: SortingRow<Meeting>[]; books: Books; editor: boolean };

export function ForYou(props: ListProps) {
  if (!props.meetings.length) return null;
  return (
    <Section title="Which book was each call about?" count={props.meetings.length} tone="waiting">
      {props.meetings.map((row) => <MeetingCard key={row.id} {...props} row={row} />)}
    </Section>
  );
}

export function ForAgent({ stale, ...props }: ListProps & { stale: boolean }) {
  if (!props.meetings.length) return null;
  const n = props.meetings.length;
  return (
    <Section title="Waiting for the sorting agent">
      <Meta>
        {stale
          ? `The sorting agent has not run for a day. Start it, or choose ${n === 1 ? 'this meeting\'s book' : 'their books'} yourself.`
          : `${n === 1 ? 'This meeting' : `These ${n} meetings`} will be sorted in the next few minutes, or you can choose now.`}
      </Meta>
      {props.meetings.map((row) => <MeetingCard key={row.id} {...props} row={row} />)}
    </Section>
  );
}
