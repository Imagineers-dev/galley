// The editor's meeting rules, each a sentence with a way to remove it, and a form to add one: a person on the call,
// or words in its title, and the book such a meeting goes to.
import { addRule, removeRule } from '../../sorting-actions';
import form from '../asset/attach-form.module.css';
import { Button } from '../parts/button';
import { Item } from '../parts/list';
import { Section } from '../parts/section';
import { Meta } from '../parts/text';
import { BookChoice } from './book-choice';

type Shown = { id: string; book: string; sentence: string };

export function Rules({ book, here, rules, books }: { book: string; here: string; rules: Shown[]; books: { book: string; title: string }[] }) {
  const titled = (r: Shown) => r.sentence.replace(new RegExp(`${r.book}$`), books.find((b) => b.book === r.book)?.title ?? r.book);
  return (
    <Section title="Your rules">
      {rules.length ? rules.map((r) => (
        <Item key={r.id} side={(
          <form action={removeRule}>
            <input type="hidden" name="book" value={book} /><input type="hidden" name="here" value={here} /><input type="hidden" name="rule" value={r.id} />
            <Button kind="small">Remove</Button>
          </form>
        )}>{titled(r)}</Item>
      )) : <Meta>No rules yet. A rule files a meeting the moment it arrives, without the agent.</Meta>}
      <form className={form.form} action={addRule}>
        <input type="hidden" name="book" value={book} /><input type="hidden" name="here" value={here} />
        <label className={form.label}>When
          <select className={form.field} name="kind">
            <option value="person">this person is on the call</option>
            <option value="title">the title has these words</option>
          </select>
        </label>
        <label className={form.label}>Name or words <input className={form.field} name="value" required maxLength={120} placeholder="Asha, or Studio sync" /></label>
        <BookChoice books={books} label="It goes to" first={book} />
        <div className={form.actions}><Button kind="small">Add the rule</Button></div>
      </form>
    </Section>
  );
}
