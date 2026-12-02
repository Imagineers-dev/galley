// The shape of a meeting record (lib/book/meeting-types.ts). Small on purpose: limits on every list and text. Every
// rule that needs only the meeting itself lives here, so a meeting can be checked whole before its transcript is kept.
import { z } from 'zod';
import { MEETING_SOURCES, SOURCE_ID } from '../book/meeting-types';

const text = z.string().trim().min(1);
const line = (most: number) => text.max(most, `at most ${most} characters`).regex(/^[^\r\n]*$/, 'one line');
const moment = z.string().datetime({ offset: true });

export const meetingBodies = {
  meeting: z
    .object({
      source: z.enum(MEETING_SOURCES),
      sourceId: z.string().regex(SOURCE_ID, 'letters, digits, dots, dashes and underscores, at most 80'),
      title: line(200),
      startedAt: moment,
      endedAt: moment,
      people: z.array(line(120)).max(50, 'at most 50 people').optional(),
      summary: text.max(2_000, 'a summary is at most 2,000 characters').optional(),
      chapters: z.array(z.object({ title: line(200), at: z.number().int().min(0) }).strict()).max(100, 'at most 100 chapters'),
      transcript: text,
      withdrawn: z.object({ reason: line(300) }).strict().optional(),
    })
    .strict()
    .refine((m) => Date.parse(m.endedAt) >= Date.parse(m.startedAt), 'A meeting ends after it starts.')
    .refine((m) => m.chapters.every((c) => c.at <= (Date.parse(m.endedAt) - Date.parse(m.startedAt)) / 1000), 'A chapter begins inside the meeting.'),
};
