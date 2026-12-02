// The editor moves a meeting to another book. Two books have two write queues, so a move cannot happen at once;
// instead it is written down first and done in steps that are each safe to repeat: keep the meeting in the new book,
// then withdraw it and its transcript in the old one, saying where it went. A move that stopped part way is finished
// by running it again. Only the editor moves meetings.
import { MAX_WRITTEN_BYTES, withdrawAsset } from './attach';
import type { Meeting } from './book/meeting-types';
import { keepMeetingText } from './meetings';
import { keyOf } from './sorting/arrive';
import { serially } from './sorting/queue';
import { readRange } from './store/files';
import { readCurrent } from './store/records';
import { keep, one } from './store/sorting';
import { Refused, write } from './write';

export type Move = { meeting: string; from: string; to: string; done: boolean };

const moveId = (from: string, meeting: string) => `${from}/${meeting}`;

/** The meeting's record and transcript text as they stand in one book. */
async function held(book: string, meeting: string): Promise<{ body: Meeting; text: string } | null> {
  const now = await readCurrent(book);
  const record = now.find((r) => r.id === meeting && r.kind === 'meeting');
  if (!record) return null;
  const body = record.body as Meeting;
  const file = (now.find((r) => r.id === body.transcript)?.body as { file?: { hash: string; size: number } } | undefined)?.file;
  const bytes = file && file.size <= MAX_WRITTEN_BYTES ? await readRange(book, file.hash, file.size) : null;
  return bytes ? { body, text: bytes.toString('utf8') } : null;
}

/** Moves a meeting, or finishes a move that stopped part way; one sorting change at a time. */
export const moveMeeting = (from: string, to: string, meeting: string) => serially(() => moving(from, to, meeting));

async function moving(from: string, to: string, meeting: string): Promise<Move> {
  if (from === to) throw new Refused(['The meeting is already in that book.']);
  const id = moveId(from, meeting);
  const begun = (await one<Move>('move', id))?.body;
  if (begun?.done && begun.to === to) return begun;
  const old = await held(from, meeting);
  // A meeting already withdrawn here is only still "here" when this very move stopped part way.
  if (!old || (old.body.withdrawn && begun?.to !== to)) throw new Refused([`"${meeting}" is not a meeting in ${from}.`]);
  const move: Move = { meeting, from, to, done: false };
  await keep('move', id, move);
  const { transcript: _, withdrawn: _w, ...rest } = old.body;
  if (!old.body.withdrawn) await keepMeetingText(to, 'editor', rest, old.text);
  const reason = `Moved to ${to}.`;
  if (!old.body.withdrawn) await write(from, { id: meeting, kind: 'meeting', by: 'editor', replaces: null, body: { ...old.body, withdrawn: { reason } } });
  const transcript = (await readCurrent(from)).find((r) => r.id === old.body.transcript);
  if (transcript && !transcript.body.withdrawn) await withdrawAsset(from, 'editor', old.body.transcript, reason);
  await keep('placement', keyOf(old.body), { book: to, by: 'editor', why: `Moved from ${from}.`, title: old.body.title });
  const done = { ...move, done: true };
  await keep('move', id, done);
  return done;
}
