// A prompt: Markdown the editor writes in the book for agents to follow, kept in the Prompts section, where a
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

/** Runs `change` over a prompt's writing and leaves its code alone: fenced blocks and `inline code` are kept exact. */
function outsideCode(text: string, change: (writing: string) => string): string {
  let fenced = false;
  return text.split('\n').map((line) => {
    const fence = /^\s*(```|~~~)/.test(line);
    if (fence) fenced = !fenced;
    return fence || fenced ? line : line.split(/((?<!\\)`[^`]*`)/).map((part, i) => (i % 2 ? part : change(part))).join('');
  }).join('\n');
}

/** A backslash the line needs: before the mark that would otherwise begin a heading, a list or a quote. */
const NEEDED = /^(\s*)(\\[#>+*-]|\d+\\[.)])/;
const apart = (writing: string, change: (rest: string) => string) => {
  const kept = NEEDED.exec(writing)?.[0] ?? '';
  return kept + change(writing.slice(kept.length));
};
const CHARS: Record<string, string> = { lt: '<', gt: '>', amp: '&' };

/**
 * A prompt as it is kept and copied, from the Markdown the editor writes: the text exactly as typed. The editor
 * escapes whatever Markdown or HTML might read as a mark ("&lt;example&gt;", "snake\_case", "C:\\temp"); an agent
 * reads the prompt as text, so those are undone, and so are the spaces the editor ends a broken line with. Ends with
 * one line break.
 */
export const asWritten = (markdown: string) => {
  const typed = (rest: string) => rest.replace(/\\([!-/:-@[-`{-~])/g, '$1').replace(/&(lt|gt|amp);/g, (_, name: string) => CHARS[name]);
  const plain = outsideCode(markdown, (w) => apart(w, typed)).replace(/^&nbsp;$/gm, '').replace(/ {2,}$/gm, '');
  return plain.trim() ? `${plain.trimEnd()}\n` : '';
};

/**
 * A kept prompt as the editor must be given it, so that what was typed is shown as typed: a tag, a backslash, an
 * underscore inside a name (the editor writes bold and italic with stars), and a table or picture in Markdown, which
 * the desk has no block for and would otherwise drop.
 */
export const forEditor = (text: string) =>
  outsideCode(text, (w) => apart(w, (rest) => rest.replace(/\\(?=[!-/:-@[-`{-~])/g, '\\\\').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/[_|]|!(?=\[)/g, '\\$&')));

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
