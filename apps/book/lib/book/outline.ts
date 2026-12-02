// What a book is about, in a few lines: its title, what it does, and its features. The sorting agent reads this, and
// only this, to choose a meeting's book. Pure.

export type Outline = { book: string; title: string; about: string; features: { title: string; about: string }[] };

type Part = { book: string; id: string; kind: string; body: Record<string, unknown> };

/** Every book's outline, from its project and feature records. */
export function outlinesOf(parts: Part[]): Outline[] {
  const byBook = new Map<string, Outline>();
  const of = (book: string) => byBook.get(book) ?? byBook.set(book, { book, title: book, about: '', features: [] }).get(book)!;
  for (const p of parts) {
    if (p.kind === 'project') Object.assign(of(p.book), { title: String(p.body.title ?? p.book), about: String(p.body.forWriter ?? '') });
    else if (!p.body.withdrawn) of(p.book).features.push({ title: String(p.body.title ?? ''), about: String(p.body.forWriter ?? '') });
  }
  return [...byBook.values()];
}
