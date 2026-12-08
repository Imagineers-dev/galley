// A piece of work's parts, as the book reads them: in order, numbered, each with its state, and whether they were read
// from the plan that governs the work now. Pure. Parts are declared by an agent (book_parts), never read from the
// plan's prose, which is written in too many shapes to read reliably.
import { editorPaperOf } from './governing';
import type { Part, Parts } from './record-types';
import type { Current } from './views';
import type { Stage, StageState } from './work-stages';

export type NumberedPart = Part & { n: number };
/** `stale`: the plan the work answers to changed after the parts were declared from it. */
export type WorkParts = { parts: NumberedPart[]; done: number; current: NumberedPart | null; stale: boolean };

/** The id of a piece of work's parts: one record per piece. */
export const partsId = (workId: string) => `parts:${workId.slice('work:'.length)}`;

/** A piece of work's parts, or null when none were declared. */
export function partsOf(now: Current, workId: string): WorkParts | null {
  const record = now.get(partsId(workId));
  if (record?.kind !== 'parts') return null;
  const body = record.body as Parts;
  const parts = body.parts.map((p, i) => ({ ...p, n: i + 1 }));
  const plan = editorPaperOf(now, workId, 'plan');
  return {
    parts,
    done: parts.filter((p) => p.state === 'done').length,
    current: parts.find((p) => p.state === 'now') ?? null,
    stale: !!plan && !!body.against && body.against !== plan.at,
  };
}

/** What the book says of parts, the same wherever they show. */
export const PARTS_WORDS = { stale: 'the plan changed after these parts were declared', none: 'No parts declared yet' } as const;

const LOOK: Record<Part['state'], StageState> = { done: 'done', now: 'current', next: 'todo' };

/** The parts as a track the stage track draws: numbered, done green, under way grey, the rest a hairline. */
export const partTrack = (wp: WorkParts): Stage[] =>
  wp.parts.map((p) => ({ name: `Part ${p.n}: ${p.title}`, short: String(p.n), state: LOOK[p.state] }));
