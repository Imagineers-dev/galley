// A choice of book, for filing or moving a meeting and for a rule. Plain form controls, so it works without script.
import form from '../asset/attach-form.module.css';

export function BookChoice({ books, name = 'to', label = 'Book', first }: { books: { book: string; title: string }[]; name?: string; label?: string; first?: string }) {
  const ordered = first ? [...books.filter((b) => b.book === first), ...books.filter((b) => b.book !== first)] : books;
  return (
    <label className={form.label}>{label}
      <select className={form.field} name={name} required>
        {ordered.map((b) => <option key={b.book} value={b.book}>{b.title}</option>)}
      </select>
    </label>
  );
}
