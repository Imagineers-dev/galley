// The rules a piece of work's parts keep: they belong to a piece of work in this book that is not finished, under the
// id that piece's parts always have, and only an agent declares or moves them. A repository's script that says what it
// is doing (galley doing) may mark a part under way and change nothing else. A piece that was replaced hands its parts
// on to the newer one. A study book has pointers instead.
import { isStudy } from '../book/study';
import { partsId } from '../book/parts';
import type { Part, Parts } from '../book/record-types';
import { type Current, replacedBy } from '../book/views';
import type { Proposed } from './check';

const same = (a: Part, b: Part) => a.title === b.title && a.tryIt === b.tryIt && a.tried === b.tried;

/** True when the new parts are the old ones with nothing changed but parts not yet begun marked under way. */
const onlyBegins = (was: Parts | undefined, is: Parts) =>
  !!was && was.against === is.against && was.parts.length === is.parts.length
  && was.parts.every((old, i) => same(old, is.parts[i]) && (old.state === is.parts[i].state || (old.state === 'next' && is.parts[i].state === 'now')));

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
  const held = now.get(record.id);
  if (record.by === 'repo') {
    if (!onlyBegins(held?.kind === 'parts' ? (held.body as Parts) : undefined, body as Parts)) out.push('A repository only marks a part under way; an agent declares the parts of a piece of work and marks them done.');
  } else if (!record.by.startsWith('agent:')) out.push('An agent declares the parts of a piece of work and moves them.');
  if (isStudy(now)) out.push('A study book breaks a step into pointers, not parts.');
  return out;
}
