// A meeting kept in the book: a recorded call, its notes and chapters, and the transcript it points to. The record
// stays small, because every write and every page reads a book's records whole; the words themselves are a written
// asset in the Meetings section. Pure.
import type { Withdrawn } from './types';

/** Where a meeting was recorded. One source so far; a new one is a new member. */
export const MEETING_SOURCES = ['hex'] as const;
export type MeetingSource = (typeof MEETING_SOURCES)[number];

/** A chapter: the topic a meeting moved to, and the second it began. */
export type Chapter = { title: string; at: number };

export type Meeting = {
  source: MeetingSource;
  /** The meeting's id where it was recorded. */
  sourceId: string;
  title: string;
  startedAt: string;
  endedAt: string;
  people?: string[];
  summary?: string;
  chapters: Chapter[];
  /** The written asset that holds the transcript. */
  transcript: string;
  withdrawn?: Withdrawn;
};

/** The section every transcript is filed in. A book has it from its first meeting. */
export const MEETINGS = 'meetings';

/** A source's own id, as it may sit inside a book id. */
export const SOURCE_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;

/** A meeting's id: one per meeting where it was recorded, so sending it again replaces it. */
export const meetingId = (source: MeetingSource, sourceId: string) => `meeting:${source}:${sourceId}`;

/** The slug of the asset that holds a meeting's transcript. */
export const transcriptSlug = (source: MeetingSource, sourceId: string) =>
  `meeting-${source}-${sourceId.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`.slice(0, 80).replace(/-$/, '');
