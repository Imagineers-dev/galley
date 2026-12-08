// A piece of work's parts: declared by an agent, one record per piece, each part moving from next to under way to done
// with what you can try; and how the book reads them, including when the plan changed after they were declared.
import { describe, expect, it } from 'vitest';
import { partTrack, partsId, partsOf } from '../lib/book/parts';
import type { BookRecord } from '../lib/book/types';
import { ids } from '../lib/book/types';
import { current } from '../lib/book/views';
import { refusals } from '../lib/rules/check';

const WORK = ids.work('tasks', 'goal');
const PLAN = ids.paper(WORK, 'plan', 'editor');
const rec = (id: string, kind: BookRecord['kind'], body: object, at = '2026-11-20T10:00:00.000Z', by = 'agent:claude'): BookRecord =>
  ({ book: 'b', id, kind, by, at, replaces: null, body: body as Record<string, unknown> });
const base = (state = 'now', project: object = {}) => [
  rec('project', 'project', { title: 'P', forWriter: 'x', ...project }),
  rec('feature:tasks', 'feature', { title: 'Tasks', slug: 'tasks', forWriter: 'x' }),
  rec(WORK, 'work', { feature: 'feature:tasks', title: 'Goal', slug: 'goal', on: '2026-11-18', state, summary: 's', origin: { words: 'w', saidOn: '2026-11-18' } }),
  rec(PLAN, 'paper', { work: WORK, kind: 'plan', for: 'editor', text: '1. Watch\n2. Check' }),
];
const parts = (list: object[], more: object = {}) => ({ work: WORK, parts: list, against: '2026-11-20T10:00:00.000Z', ...more });
const two = [{ title: 'A task you can watch', tryIt: 'Ask for the test skill', state: 'done', tried: 'Open the line under the message' }, { title: 'Checked before it reaches you', state: 'now' }];
const proposed = (body: object, by = 'agent:claude', id = partsId(WORK)) => ({ id, kind: 'parts' as const, by, replaces: null, body: body as Record<string, unknown> });

describe('the rules for parts', () => {
  it('lets an agent declare the parts of a piece under way', () => {
    expect(refusals(current(base()), proposed(parts(two)))).toEqual([]);
  });

  it('asks for what you can try before a part is done', () => {
    expect(refusals(current(base()), proposed(parts([{ title: 'Watch', state: 'done' }])))).toEqual(['parts.parts.0: a part is done only with what you can try now (tried)']);
  });

  it('refuses parts of a finished piece, of no piece, under another id, from the editor, or in a study book', () => {
    expect(refusals(current(base('done')), proposed(parts(two)))).toContain('This work is finished; its parts no longer move.');
    expect(refusals(current(base()), proposed(parts(two, { work: 'work:tasks/none' })))).toContain('Work "work:tasks/none" is not a piece of work in this book.');
    expect(refusals(current(base()), proposed(parts(two), 'agent:claude', 'parts:tasks/other'))).toContain(`The parts of this work are ${partsId(WORK)}.`);
    expect(refusals(current(base()), proposed(parts(two), 'editor'))).toContain('An agent declares the parts of a piece of work and moves them.');
    expect(refusals(current(base('now', { kind: 'study' })), proposed(parts(two)))).toContain('A study book breaks a step into pointers, not parts.');
  });

  it('hands the parts of a replaced piece on to the newer one', () => {
    const newer = { ...rec(ids.work('tasks', 'goal-again'), 'work', { feature: 'feature:tasks', title: 'Goal', slug: 'goal-again', on: '2026-11-19', state: 'now', summary: 's', origin: { words: 'w', saidOn: '2026-11-19' } }), replaces: WORK };
    expect(refusals(current([...base(), newer]), proposed(parts(two)))).toContain(`This work was replaced by "${newer.id}"; its parts belong there.`);
  });

  it('holds a piece to at most twelve one-line parts', () => {
    const many = Array.from({ length: 13 }, (_, i) => ({ title: `Part ${i}`, state: 'next' }));
    expect(refusals(current(base()), proposed(parts(many)))).toEqual(['parts.parts: a piece of work has at most 12 parts']);
    expect(refusals(current(base()), proposed(parts([{ title: 'Two\nlines', state: 'next' }])))[0]).toMatch(/one line/);
  });
});

describe('how the book reads parts', () => {
  it('numbers them in order, counts what is done and names the part under way', () => {
    const wp = partsOf(current([...base(), rec(partsId(WORK), 'parts', parts(two))]), WORK);
    expect(wp).toMatchObject({ done: 1, current: { n: 2, title: 'Checked before it reaches you' }, stale: false });
    expect(partTrack(wp!).map((s) => [s.short, s.state])).toEqual([['1', 'done'], ['2', 'current']]);
  });

  it('says when the plan changed after the parts were read from it', () => {
    const newer = rec(PLAN, 'paper', { work: WORK, kind: 'plan', for: 'editor', text: '1. Watch\n2. Check\n3. More' }, '2026-11-25T10:00:00.000Z');
    expect(partsOf(current([...base(), rec(partsId(WORK), 'parts', parts(two)), newer]), WORK)?.stale).toBe(true);
  });

  it('is nothing when no parts were declared', () => {
    expect(partsOf(current(base()), WORK)).toBeNull();
  });
});
