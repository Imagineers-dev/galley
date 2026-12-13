// A prompt: plain text the editor writes in the book for agents to follow, kept in the Prompts section, where a
// folder is a problem space. Here: how a prompt is named and addressed, and how the words the editor has not saved
// yet are kept in their browser. Pure: the desk (app/ui/prompt) and the write (lib/prompts.ts) both read this.
import { slugify } from './types';

/** A prompt's title when the editor gave none: its first line with words, kept short. */
export const titleFromText = (text: string) => (text.split('\n').find((line) => line.trim()) ?? '').trim().replace(/^[#>*\-\s]+/, '').slice(0, 80).trim();

/** The slug a new prompt takes: its problem space's last part, then its title; `taken` adds a number until it is free. */
export function promptSlug(folder: string, title: string, taken: (slug: string) => boolean): string {
  const base = slugify(`${folder.split('/').at(-1) ?? ''} ${title}`) || 'prompt';
  for (let n = 1; ; n++) {
    const slug = n === 1 ? base : `${base}-${n}`;
    if (!taken(slug)) return slug;
  }
}

/** What the editor hands an agent to point it at a prompt in the book. */
export const promptAddress = (book: string, id: string, title: string) =>
  `Read the prompt "${title}" in the Galley book "${book}" (book_read_asset with book "${book}" and asset "${id}"), and follow it.`;

/** What the desk holds: the problem space, the title and the prompt. */
export type Words = { folder: string; title: string; text: string };
/** Unsaved words kept in the browser, with the version of the prompt they were written over (null for a new one). */
export type Draft = Words & { base: string | null };

export const draftKey = (book: string, id: string) => `galley-prompt:${book}:${id}`;
export const sameWords = (a: Words, b: Words) => a.folder === b.folder && a.title === b.title && a.text === b.text;

/** A kept draft read back, or null when nothing usable was kept. */
export function readDraft(raw: string | null): Draft | null {
  try {
    const d = JSON.parse(raw ?? 'null') as Partial<Draft> | null;
    if (!d || typeof d.text !== 'string') return null;
    return { folder: String(d.folder ?? ''), title: String(d.title ?? ''), text: d.text, base: typeof d.base === 'string' ? d.base : null };
  } catch {
    return null;
  }
}

/**
 * What to do with a kept draft when the desk opens: nothing when it says what the book says; put it back when it was
 * written over the version now in the book; and ask when the book has moved on since, so neither is lost unasked.
 */
export function draftStands(draft: Draft | null, base: string | null, saved: Words): 'none' | 'restore' | 'ask' {
  if (!draft || sameWords(draft, saved)) return 'none';
  return draft.base === base ? 'restore' : 'ask';
}
