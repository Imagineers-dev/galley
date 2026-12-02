// Meetings arriving on a throwaway database: a rule files at once, a resend goes back to its book, the rest wait in
// Arriving; the agent cannot file against a rule, the editor can; an unsure meeting keeps its guesses.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { throwawayDatabase } from './helpers/db';

let db: Awaited<ReturnType<typeof throwawayDatabase>>;
let arriving: typeof import('../lib/sorting/arrive');
let sorting: typeof import('../lib/store/sorting');
let records: typeof import('../lib/store/records');
let writer: typeof import('../lib/write');

const agent = 'agent:claude';
const meeting = (sourceId: string, more: object = {}) => ({
  source: 'hex' as const, sourceId, title: 'Weekly call', startedAt: '2026-12-01T10:00:00Z', endedAt: '2026-12-01T10:30:00Z',
  chapters: [], turns: [{ at: 0, who: 'You', text: 'Hello.' }], ...more,
});

beforeAll(async () => {
  db = await throwawayDatabase('book_arrive');
  arriving = await import('../lib/sorting/arrive');
  sorting = await import('../lib/store/sorting');
  records = await import('../lib/store/records');
  writer = await import('../lib/write');
  for (const book of ['shop', 'studio']) {
    await writer.write(book, { id: 'project', kind: 'project', by: agent, replaces: null, body: { title: book, forWriter: 'x' } });
  }
  await sorting.keep('rule', 'r1', { id: 'r1', book: 'studio', when: { person: 'Asha' } });
}, 60_000);
afterAll(async () => db?.drop());

const meetingsIn = async (book: string) => (await records.readCurrent(book)).filter((r) => r.kind === 'meeting').map((r) => r.id);

describe('a meeting arriving', () => {
  it('goes straight to the book a rule names', async () => {
    expect(await arriving.arrive(meeting('m1', { people: ['Asha'] }))).toMatchObject({ book: 'studio', by: 'rule' });
    expect(await meetingsIn('studio')).toEqual(['meeting:hex:m1']);
  });

  it('with no rule waits in Arriving, in no book', async () => {
    expect(await arriving.arrive(meeting('m2'))).toBeNull();
    expect((await sorting.all('arrival')).map((a) => a.id)).toEqual(['hex:m2']);
    expect([...(await meetingsIn('shop')), ...(await meetingsIn('studio'))]).not.toContain('meeting:hex:m2');
  });

  it('is filed by the agent, with its words, and leaves Arriving', async () => {
    expect(await arriving.file('hex:m2', 'shop', 'agent', 'It is about the shop.')).toMatchObject({ book: 'shop', by: 'agent' });
    expect(await meetingsIn('shop')).toEqual(['meeting:hex:m2']);
    expect(await sorting.all('arrival')).toEqual([]);
  });

  it('sent again goes back to the book it is in, never to Arriving', async () => {
    expect(await arriving.arrive(meeting('m2', { title: 'Weekly call, renamed' }))).toMatchObject({ book: 'shop' });
    expect(await sorting.all('arrival')).toEqual([]);
  });

  it('cannot be filed by the agent against a rule, but can by the editor', async () => {
    await sorting.keep('rule', 'r2', { id: 'r2', book: 'shop', when: { titleHas: 'pricing' } });
    expect(await arriving.arrive(meeting('m3', { title: 'Pricing', people: ['Asha'] }))).toBeNull();
    expect((await sorting.one<{ conflict: string[] }>('arrival', 'hex:m3'))?.body.conflict?.sort()).toEqual(['shop', 'studio']);
    await expect(arriving.file('hex:m3', 'shop', 'agent', 'guess')).rejects.toThrow(/editor chooses/);
    expect(await arriving.file('hex:m3', 'shop', 'editor', 'You chose it.')).toMatchObject({ book: 'shop', by: 'editor' });
  });

  it('left unsure keeps the agent\'s guesses for the editor, even when sent again', async () => {
    await arriving.arrive(meeting('m4'));
    await arriving.unsure('hex:m4', [{ book: 'shop', why: 'mentions prices' }]);
    await arriving.arrive(meeting('m4', { summary: 'Written later.' }));
    expect((await sorting.one<{ guesses: unknown[] }>('arrival', 'hex:m4'))?.body.guesses).toHaveLength(1);
  });

  it('is filed once when the agent and the editor file it at the same moment', async () => {
    await arriving.arrive(meeting('m5'));
    const both = await Promise.allSettled([arriving.file('hex:m5', 'shop', 'agent', 'a'), arriving.file('hex:m5', 'studio', 'editor', 'b')]);
    expect(both.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect([...(await meetingsIn('shop')), ...(await meetingsIn('studio'))].filter((id) => id === 'meeting:hex:m5')).toHaveLength(1);
  });

  it('kept in a book before sorting existed goes back to that book', async () => {
    const { keepMeeting } = await import('../lib/meetings');
    await keepMeeting('studio', 'repo', meeting('old'));
    expect(await arriving.arrive(meeting('old'))).toMatchObject({ book: 'studio', by: 'resent' });
  });
});
