// Which agents are working in a book right now, kept in this server's memory and never in the book: a status written
// every few minutes would crowd the records and redraw every page. Each agent whose key may write the book is heard on
// every tool call it makes there; it says which piece and part it is on, and what it is doing, with book_doing. A
// restart forgets it all until agents next call. Kept on globalThis so every route shares it, like the write queues.

import type { Presence } from '../book/working';

const books: Map<string, Map<string, Presence>> = ((globalThis as { __bookPresence?: Map<string, Map<string, Presence>> }).__bookPresence ??= new Map());

const of = (book: string) => books.get(book) ?? books.set(book, new Map()).get(book)!;

/** The agent made a call in the book. */
export function heard(book: string, who: string, at = new Date().toISOString()): void {
  const held = of(book).get(who);
  of(book).set(who, { ...held, who, heard: at });
}

/** The agent says what it is doing: which piece, which part, in one line. */
export function saying(book: string, who: string, said: { work: string; part?: number; line: string }, at = new Date().toISOString()): void {
  of(book).set(who, { who, heard: at, said: { ...said, at } });
}

/** Everyone heard in the book since this server started, most recently heard first. */
export const presenceIn = (book: string): Presence[] => [...(books.get(book)?.values() ?? [])].sort((a, b) => b.heard.localeCompare(a.heard));
