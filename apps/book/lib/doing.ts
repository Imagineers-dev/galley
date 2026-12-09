// Saying what you are doing on a piece of work, the one way for agents' tools (book_doing) and a repository's scripts
// (galley doing, through /api/doing) alike. The line is kept in the server's memory (lib/server/presence.ts) and
// shown live to the editor; naming a part not yet begun also marks it under way in the book.
import { z } from 'zod';
import { partsId } from './book/parts';
import type { Part, Parts } from './book/record-types';
import { type Current, currentOf, replacedBy } from './book/views';
import { stirred } from './changes';
import { saying } from './server/presence';
import { readCurrent } from './store/records';
import { Refused, writeFrom } from './write';

/** What is said: the piece of work, the part's number when one is named, and one line in plain words. */
export const said = {
  work: z.string().describe('The piece of work, by id (work:<feature>/<slug>)'),
  part: z.number().int().min(1).describe('The part, by its number (1 is the first)'),
  line: z.string().trim().min(1).max(300),
};
export type Said = { work: string; part?: number; line: string };

/** Who says it: the name the editor sees it under, and the writer the book records a part's move by. */
export type Sayer = { who: string; by: string };

/** A piece's parts, refused when it has none or the number is not one of them. */
export function partsIn(now: Current, workId: string, n?: number): Parts {
  const record = now.get(partsId(workId));
  if (record?.kind !== 'parts') throw new Refused([`"${workId}" has no parts yet. Declare them with book_parts once its plan is approved.`]);
  const body = record.body as Parts;
  if (n !== undefined && !body.parts[n - 1]) throw new Refused([`"${workId}" has ${body.parts.length} parts; there is no part ${n}.`]);
  return body;
}

/** Writes a piece's parts with one part changed. */
export const movePart = (book: string, by: string, workId: string, part: number, change: (p: Part) => Part) =>
  writeFrom(book, (now) => {
    const body = partsIn(now, workId, part);
    return { id: partsId(workId), kind: 'parts', by, replaces: null, body: { ...body, parts: body.parts.map((p, i) => (i === part - 1 ? change(p) : p)) } };
  });

/** Shows the line to the editor and marks a part not yet begun under way. Refused for a piece that is not being worked on. */
export async function doing(book: string, { who, by }: Sayer, { work, part, line }: Said): Promise<{ shown: true; note?: string }> {
  const now = currentOf(await readCurrent(book));
  const piece = now.get(work);
  if (piece?.kind !== 'work') throw new Refused([`"${work}" is not a piece of work in this book.`]);
  if (piece.body.state === 'done') throw new Refused([`"${work}" is finished. Say which piece you are on now.`]);
  const newer = replacedBy(now).get(work);
  if (newer) throw new Refused([`"${work}" was replaced by "${newer}". Say that you are on the newer piece.`]);
  const begins = part !== undefined && partsIn(now, work, part).parts[part - 1].state === 'next';
  // Said first, so a later call that writes nothing never loses to this one's slower write.
  saying(book, who, { work, ...(part ? { part } : {}), line });
  stirred(book);
  if (begins) await movePart(book, by, work, part, (p) => ({ ...p, state: 'now' }));
  return { shown: true, ...(piece.body.state === 'next' ? { note: 'This work is still marked next; mark it under way with book_update_work.' } : {}) };
}
