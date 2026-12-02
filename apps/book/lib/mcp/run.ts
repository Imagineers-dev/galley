// Shared plumbing for the book's MCP tools: who is calling and which books their key may write, and how answers
// and refusals are returned. A tool names its writer with `as(x, book)`, which refuses a book outside the key.
import { z } from 'zod';
import { ICON_TONES, ICON_WEIGHTS } from '../book/icons';
import { isBookName } from '../routes';
import { reasonsOf } from '../server/errors';
import { type Caller, mayRead } from '../server/keys';
import { Refused } from '../write';

export type Extra = { authInfo?: { clientId?: string; extra?: { books?: string[]; mayStart?: boolean; sorts?: boolean } } };

/** The caller behind a tool call, as the key named it. */
export const callerIn = (extra: Extra): Caller => ({
  who: `agent:${extra.authInfo?.clientId ?? 'unknown'}`,
  books: extra.authInfo?.extra?.books ?? [],
  mayStart: !!extra.authInfo?.extra?.mayStart,
  sorts: !!extra.authInfo?.extra?.sorts,
});

/** The refusal for a book the caller's key does not cover. */
export const notYourBook = (book: string) => new Refused([`Your key is not for the "${book}" book.`]);

/** The agent writing to `book`, as the book records it; refused when its key does not cover that book. */
export function as(extra: Extra, book: string): string {
  const books = extra.authInfo?.extra?.books ?? [];
  if (!books.includes(book)) throw notYourBook(book);
  return `agent:${extra.authInfo?.clientId ?? 'unknown'}`;
}

/** Whether the calling agent may read `book`: its key names it, or the key is read-only. */
export const mayReadBook = (extra: Extra, book: string) => mayRead(callerIn(extra), book);

/** The agent starting `book`: its key must allow starting books, and the name must follow the book-name rule. */
export function starting(extra: Extra, book: string): string {
  if (!extra.authInfo?.extra?.mayStart) throw new Refused(['Your key may not start a book.']);
  if (!isBookName(book)) throw new Refused([`"${book}" is not a book name: lower-case letters, digits and hyphens, and not a page's name.`]);
  return `agent:${extra.authInfo?.clientId ?? 'unknown'}`;
}

export async function run(task: () => Promise<unknown>) {
  try {
    return { content: [{ type: 'text' as const, text: JSON.stringify(await task(), null, 2) }] };
  } catch (error) {
    return { isError: true, content: [{ type: 'text' as const, text: `Refused:\n- ${reasonsOf(error).join('\n- ')}` }] };
  }
}

export const book = z.string().describe('The project, e.g. "example-app".');

/**
 * The icon an agent gives what it makes: required for anything new that the sidebar shows (a chapter or feature, a
 * section, a document or slides), so the book reads at a glance. The record's own rules check the name.
 */
export const iconInput = z
  .object({
    name: z.string().describe('A Phosphor icon name that fits what it is, e.g. "flask", "chart-line-up", "users-three"; find one with book_find_icon'),
    weight: z.enum(ICON_WEIGHTS).optional().describe('regular when left out; duotone or fill stand out'),
    tone: z.enum(ICON_TONES).optional().describe('ink when left out; a tone names a kind of thing, never a state'),
  })
  .describe('Required for a new one: its icon, chosen for what it is. Find a fitting one with book_find_icon first.');

/** Refused when something new comes without its icon. */
export function iconFor(isNew: boolean, icon: z.infer<typeof iconInput> | undefined, what: string) {
  if (isNew && !icon) throw new Refused([`Give the new ${what} an icon that fits it: find one with book_find_icon, then pass icon: { name, weight?, tone? }.`]);
  return icon ? { name: icon.name, ...(icon.weight ? { weight: icon.weight } : {}), ...(icon.tone ? { tone: icon.tone } : {}) } : undefined;
}
export const day = z.string().describe('A date, YYYY-MM-DD');
export const origin = z
  .union([
    z.object({ words: z.string(), saidOn: day }).describe("The editor's words, quoted, and the day"),
    z.object({ work: z.string() }).describe('An earlier piece of work, by id'),
    z.object({ event: z.string() }).describe('Something that happened, by event id'),
    z.object({ meeting: z.string(), at: z.number().int().min(0).optional() }).describe('A meeting, by id, and the second in it where it was said'),
  ])
  .describe('How this work began. Required.');
export const verdict = z
  .object({ served: z.enum(['yes', 'partly', 'no']), words: z.string().optional() })
  .describe('Whether it served its users, and why');
