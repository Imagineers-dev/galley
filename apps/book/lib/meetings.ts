// Keeping a meeting in the book, the one way for every recorder: the transcript is written as a document in the
// Meetings section (lib/attach.ts keeps its bytes outside the queue, with the book's size limits), then the meeting
// record points to it. Sending the same meeting again writes a new version of both, never a second meeting.
import { MAX_WRITTEN_BYTES, writeDocument } from './attach';
import { MEETINGS, type Meeting, type MeetingSource, meetingId, transcriptSlug } from './book/meeting-types';
import { type BookRecord, ids } from './book/types';
import { meetingBodies } from './rules/bodies-meetings';
import { readCurrent } from './store/records';
import { Refused, write } from './write';

/** One turn of a transcript: who spoke, from which second, and what they said. */
export type Turn = { at: number; who: string; text: string };

export type Arriving = Omit<Meeting, 'transcript' | 'withdrawn'> & { source: MeetingSource; turns: Turn[] };

const clock = (seconds: number) => {
  const h = Math.floor(seconds / 3600);
  const m = String(Math.floor((seconds % 3600) / 60)).padStart(2, '0');
  const s = String(Math.floor(seconds % 60)).padStart(2, '0');
  return h ? `${h}:${m}:${s}` : `${m}:${s}`;
};

const speaker = (who: string) => who.replace(/[^\p{L}\p{N} .'-]/gu, '').trim() || 'Someone';
const words = (text: string) => text.replace(/\s+/g, ' ').trim();

/**
 * The transcript as a page of the book, laid out as Hex writes it: each turn is one speaker's words until someone else
 * speaks, under their name and the time it began; a chapter is a heading where it begins. A recorder that hears speech
 * in short pieces still reads as whole turns.
 */
export function transcriptText(m: Arriving): string {
  const chapters = [...m.chapters].sort((a, b) => a.at - b.at);
  const out = [`# ${m.title}`];
  let next = 0;
  let turn: { who: string; at: number; text: string[] } | null = null;
  const close = () => turn && out.push(`**${turn.who}** · ${clock(turn.at)}\n${turn.text.join(' ')}`);
  for (const t of m.turns) {
    let heading = false;
    while (next < chapters.length && chapters[next].at <= t.at) {
      if (!heading) close(), (turn = null), (heading = true);
      out.push(`## ${words(chapters[next++].title)}`);
    }
    if (turn && turn.who === speaker(t.who)) turn.text.push(words(t.text));
    else close(), (turn = { who: speaker(t.who), at: t.at, text: [words(t.text)] });
  }
  close();
  return out.join('\n\n');
}

export async function keepMeeting(book: string, by: string, m: Arriving): Promise<BookRecord> {
  const { turns: _, ...meeting } = m;
  return keepMeetingText(book, by, meeting, transcriptText(m));
}

/** The meeting without its words, as its record holds it. */
export type MeetingOnly = Omit<Arriving, 'turns'>;

/** Keeps a meeting whose transcript is already written out: arriving, or moved from another book. */
export async function keepMeetingText(book: string, by: string, meeting: MeetingOnly, text: string): Promise<BookRecord> {
  // The meeting's shape is checked before its transcript is kept, so a meeting the book refuses leaves nothing behind.
  const shape = meetingBodies.meeting.safeParse({ ...meeting, transcript: 'checked-after' });
  if (!shape.success) throw new Refused(shape.error.issues.map((i) => (i.path.length ? `${i.path.join('.')}: ${i.message}` : i.message)));
  if (new TextEncoder().encode(text).length > MAX_WRITTEN_BYTES) throw new Refused(["A meeting's transcript is at most 1 MB, about six hours of talk."]);
  const now = await readCurrent(book);
  const held = now.find((r) => r.id === meetingId(meeting.source, meeting.sourceId))?.body.transcript as string | undefined;
  // A transcript withdrawn when its meeting moved away stays withdrawn; a meeting moved back gets a new one.
  const live = held && !now.find((r) => r.id === held)?.body.withdrawn ? held : undefined;
  const base = transcriptSlug(meeting.source, meeting.sourceId);
  const slug = [base, ...Array.from({ length: 20 }, (_, n) => `${base}-${n + 2}`)].find((s) => !now.some((r) => r.id === ids.asset(s)));
  if (!live && !slug) throw new Refused(['This meeting has moved too many times.']);
  const transcript = await writeDocument(book, by, {
    ...(live ? { asset: live } : { slug, place: { section: MEETINGS, folder: '' } }),
    title: meeting.title, format: 'markdown', text,
    icon: { name: 'microphone', weight: 'regular', tone: 'teal' },
  });
  return write(book, { id: meetingId(meeting.source, meeting.sourceId), kind: 'meeting', by, replaces: null, body: { ...meeting, transcript: transcript.id } });
}
