// The rules a meeting keeps against the rest of the book (its own shape is in bodies-meetings.ts), and the rule for
// work that began from one.
import type { Asset } from '../book/asset-types';
import { MEETINGS, type Meeting, meetingId } from '../book/meeting-types';
import type { Work } from '../book/types';
import type { Current } from '../book/views';
import type { Proposed } from './check';

function meetingRules(now: Current, id: string, m: Meeting): string[] {
  const out: string[] = [];
  if (id !== meetingId(m.source, m.sourceId)) out.push(`This meeting's id is ${meetingId(m.source, m.sourceId)}.`);
  const words = now.get(m.transcript);
  if (words?.kind !== 'asset' || (words.body as Asset).section !== MEETINGS) out.push(`The transcript "${m.transcript}" is not a document in the Meetings section.`);
  return out;
}

export function meetingRefusals(now: Current, record: Proposed, body: Record<string, unknown>): string[] {
  if (record.kind === 'meeting') return meetingRules(now, record.id, body as Meeting);
  const origin = record.kind === 'work' ? (body as Work).origin : undefined;
  if (origin && 'meeting' in origin && now.get(origin.meeting)?.kind !== 'meeting') return [`Origin meeting "${origin.meeting}" is not a meeting in this book.`];
  return [];
}
