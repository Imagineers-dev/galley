// The shape of a piece of work's parts. Refusals carry plain words, because agents read them.
import { z } from 'zod';
import { MAX_PARTS } from '../book/record-types';

const line = (most: number) => z.string().trim().min(1).max(most).regex(/^[^\r\n]*$/, 'one line');

const part = z.object({
  title: line(80),
  tryIt: line(300).optional(),
  state: z.enum(['next', 'now', 'done']),
  tried: line(300).optional(),
}).strict().refine((p) => p.state !== 'done' || !!p.tried, 'a part is done only with what you can try now (tried)');

export const partsBodies = {
  parts: z.object({
    work: z.string().trim().min(1),
    parts: z.array(part).min(1, 'a piece of work has at least one part').max(MAX_PARTS, `a piece of work has at most ${MAX_PARTS} parts`),
    against: z.string().datetime().optional(),
  }).strict(),
} as const;
