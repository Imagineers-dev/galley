// The rules a piece of work's parts keep: they belong to a piece of work in this book that is not finished, under the
// id that piece's parts always have, and only an agent declares or moves them. A piece that was replaced hands its parts
// on to the newer one. A study book has pointers instead.
import { isStudy } from '../book/study';
import { partsId } from '../book/parts';
import { type Current, replacedBy } from '../book/views';
import type { Proposed } from './check';

export function partsRefusals(now: Current, record: Proposed, body: Record<string, unknown>): string[] {
  if (record.kind !== 'parts') return [];
  const workId = String(body.work);
  const work = now.get(workId);
  if (work?.kind !== 'work') return [`Work "${workId}" is not a piece of work in this book.`];
  const out: string[] = [];
  if (record.id !== partsId(workId)) out.push(`The parts of this work are ${partsId(workId)}.`);
  if (work.body.state === 'done') out.push('This work is finished; its parts no longer move.');
  const newer = replacedBy(now).get(workId);
  if (newer) out.push(`This work was replaced by "${newer}"; its parts belong there.`);
  if (!record.by.startsWith('agent:')) out.push('An agent declares the parts of a piece of work and moves them.');
  if (isStudy(now)) out.push('A study book breaks a step into pointers, not parts.');
  return out;
}
