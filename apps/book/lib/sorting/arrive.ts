// A meeting arrives, from Hex or another recorder, and is placed: back in the book it is already in, into the book
// the editor's rules name, or into Arriving to wait for the sorting agent or the editor. Filing is the one way a
// meeting leaves Arriving for a book.
import type { MeetingSource } from '../book/meeting-types';
import { type Rule, ruleFor, sentenceOf } from '../book/sorting-rules';
import { type Arriving, type Turn, keepMeeting } from '../meetings';
import { meetingBodies } from '../rules/bodies-meetings';
import { meetingId } from '../book/meeting-types';
import { putFile, readRange } from '../store/files';
import { bookHolding } from '../store/records';
import { ARRIVING_FILES, all, drop, keep, one } from '../store/sorting';
import { Refused } from '../write';
import { serially } from './queue';

/** Who put a meeting in its book. */
export type PlacedBy = 'rule' | 'agent' | 'editor' | 'resent';

/** Where a meeting went, kept so a resend goes back there and the Sorting page can say why. */
export type Placement = { book: string; by: PlacedBy; why: string; title: string };

/** A meeting waiting in Arriving: everything but its words, which are kept as a file. */
export type Waiting = Omit<Arriving, 'turns'> & { words: { hash: string; size: number }; opening: string; conflict?: string[]; guesses?: { book: string; why: string }[] };

/** About 2,000 words of a meeting's opening: enough for the sorting agent to know what it was about. */
const OPENING_CHARACTERS = 12_000;

/** One meeting's key in sorting's table: its source and its id there. */
export const keyOf = (m: { source: MeetingSource; sourceId: string }) => `${m.source}:${m.sourceId}`;

const bytesOf = (turns: Turn[]) => new TextEncoder().encode(JSON.stringify(turns));

/** Files a meeting into a book and records where it went. */
async function place(m: Arriving, book: string, by: PlacedBy, why: string): Promise<Placement> {
  await keepMeeting(book, 'repo', m);
  const placement = { book, by, why, title: m.title };
  await keep('placement', keyOf(m), placement);
  return placement;
}

/** Takes in one meeting. Answers where it went, or null when it waits in Arriving. */
export const arrive = (m: Arriving) => serially(() => arriving(m));

async function arriving(m: Arriving): Promise<Placement | null> {
  const { turns: _t, ...meeting } = m;
  const shape = meetingBodies.meeting.safeParse({ ...meeting, transcript: 'checked-later' });
  if (!shape.success) throw new Refused(shape.error.issues.map((i) => (i.path.length ? `${i.path.join('.')}: ${i.message}` : i.message)));
  const placed = await one<Placement>('placement', keyOf(m));
  if (placed) return place(m, placed.body.book, placed.body.by, placed.body.why);
  // A meeting kept in a book before sorting existed has no placement, but it has a book.
  const holding = await bookHolding(meetingId(m.source, m.sourceId));
  if (holding) return place(m, holding, 'resent', 'It was already in this book.');
  const rules = (await all<Rule>('rule')).map((r) => r.body);
  const answer = ruleFor(m, rules);
  if (answer && 'book' in answer) return place(m, answer.book, 'rule', answer.rules.map((r) => sentenceOf(r)).join('; '));
  const bytes = bytesOf(m.turns);
  const opening = m.turns.map((t) => `${t.who}: ${t.text}`).join('\n').slice(0, OPENING_CHARACTERS);
  // Sent again while it waits (a summary written later): the agent's guesses stay.
  const before = (await one<Waiting>('arrival', keyOf(m)))?.body;
  const waiting: Waiting = {
    ...meeting, words: { hash: await putFile(ARRIVING_FILES, bytes), size: bytes.length }, opening,
    ...(answer ? { conflict: answer.conflict } : {}), ...(before?.guesses ? { guesses: before.guesses } : {}),
  };
  await keep('arrival', keyOf(m), waiting);
  return null;
}

/** A waiting meeting's words, read back from where Arriving keeps them. */
export async function wordsOf(w: Waiting): Promise<Turn[]> {
  const bytes = await readRange(ARRIVING_FILES, w.words.hash, w.words.size);
  if (!bytes) throw new Refused(['This meeting\'s words are missing from Arriving.']);
  return JSON.parse(bytes.toString('utf8')) as Turn[];
}

/** Files a waiting meeting into a book, by the sorting agent or the editor, if the rules allow it. */
export const file = (key: string, book: string, by: 'agent' | 'editor', why: string) => serially(() => filing(key, book, by, why));

async function filing(key: string, book: string, by: 'agent' | 'editor', why: string): Promise<Placement> {
  const waiting = await one<Waiting>('arrival', key);
  if (!waiting) throw new Refused([`No meeting "${key}" is waiting in Arriving: it may have been filed already.`]);
  const { words: _w, opening: _o, conflict: _c, guesses: _g, ...meeting } = waiting.body;
  const answer = ruleFor(meeting, (await all<Rule>('rule')).map((r) => r.body));
  if (by === 'agent' && answer && !('book' in answer && answer.book === book)) {
    throw new Refused([`Your rules decide this meeting: ${'book' in answer ? `it goes to ${answer.book}` : 'they disagree, so the editor chooses'}.`]);
  }
  const placement = await place({ ...meeting, turns: await wordsOf(waiting.body) }, book, by, why);
  await drop('arrival', key);
  return placement;
}

/** The sorting agent could not decide: the meeting waits for the editor, with its guesses. */
export const unsure = (key: string, guesses: { book: string; why: string }[]) => serially(async () => {
  const waiting = await one<Waiting>('arrival', key);
  if (!waiting) throw new Refused([`No meeting "${key}" is waiting in Arriving.`]);
  await keep('arrival', key, { ...waiting.body, guesses });
});
