// "Move to another book" on a meeting: the editor names the book it belongs in; it leaves this one, saying where it went.
import { moveMeetingTo } from '../../sorting-actions';
import form from '../asset/attach-form.module.css';
import { Button } from '../parts/button';
import { Section } from '../parts/section';
import { Meta } from '../parts/text';
import { BookChoice } from './book-choice';

/** Finishes a move that stopped part way: the same move, run again. */
export function FinishMove({ book, move }: { book: string; move: { meeting: string; from: string; to: string } }) {
  return (
    <form action={moveMeetingTo}>
      <input type="hidden" name="book" value={book} /><input type="hidden" name="meeting" value={move.meeting} />
      <input type="hidden" name="from" value={move.from} /><input type="hidden" name="to" value={move.to} />
      <Button kind="small">Finish the move</Button>
    </form>
  );
}

export function MoveForm({ book, meeting, books }: { book: string; meeting: string; books: { book: string; title: string }[] }) {
  const others = books.filter((b) => b.book !== book);
  if (!others.length) return null;
  return (
    <Section title="In the wrong book?">
      <Meta>Move this meeting, words and all, to the book it was about. This book will say where it went, and the sorting agent learns from it.</Meta>
      <form className={form.form} action={moveMeetingTo}>
        <input type="hidden" name="book" value={book} />
        <input type="hidden" name="from" value={book} />
        <input type="hidden" name="meeting" value={meeting} />
        <BookChoice books={others} label="Move it to" />
        <div className={form.actions}><Button kind="small">Move to that book</Button></div>
      </form>
    </Section>
  );
}
