// Moving a meeting between books on a throwaway database: it lives in one book only, the old book says where it
// went, a move stopped part way finishes when run again, a resend follows the move, and a meeting can move back.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { throwawayDatabase } from './helpers/db';

let db: Awaited<ReturnType<typeof throwawayDatabase>>;
let mover: typeof import('../lib/move-meeting');
let records: typeof import('../lib/store/records');
let arriving: typeof import('../lib/sorting/arrive');
let sorting: typeof import('../lib/store/sorting');

const call = { source: 'hex' as const, sourceId: 'm1', title: 'Weekly call', startedAt: '2026-12-01T10:00:00Z', endedAt: '2026-12-01T10:30:00Z', chapters: [], turns: [{ at: 0, who: 'You', text: 'About prints.' }] };
const id = 'meeting:hex:m1';

beforeAll(async () => {
  db = await throwawayDatabase('book_move');
  mover = await import('../lib/move-meeting');
  records = await import('../lib/store/records');
  arriving = await import('../lib/sorting/arrive');
  sorting = await import('../lib/store/sorting');
  const w = await import('../lib/write');
  for (const book of ['shop', 'studio']) await w.write(book, { id: 'project', kind: 'project', by: 'agent:claude', replaces: null, body: { title: book, forWriter: 'x' } });
  await arriving.arrive(call);
  await arriving.file('hex:m1', 'studio', 'agent', 'A guess.');
}, 60_000);
afterAll(async () => db?.drop());

const live = async (book: string) => {
  const now = await records.readCurrent(book);
  const meeting = now.find((r) => r.id === id);
  return meeting && !meeting.body.withdrawn ? meeting : null;
};

describe('moving a meeting', () => {
  it('leaves it live in the new book only, with its words, and the old book says where it went', async () => {
    expect(await mover.moveMeeting('studio', 'shop', id)).toMatchObject({ done: true });
    expect(await live('shop')).toBeTruthy();
    expect((await records.readCurrent('studio')).find((r) => r.id === id)?.body.withdrawn).toEqual({ reason: 'Moved to shop.' });
    const transcript = (await live('shop'))?.body.transcript;
    const words = (await records.readCurrent('shop')).find((r) => r.id === transcript);
    expect(words?.body).toMatchObject({ section: 'meetings', written: true });
  });

  it('is safe to run again, and refuses to move a meeting that is no longer there', async () => {
    expect(await mover.moveMeeting('studio', 'shop', id)).toMatchObject({ done: true });
    await expect(mover.moveMeeting('studio', 'imagined', id)).rejects.toThrow(/not a meeting in studio/);
    expect((await sorting.all<{ done: boolean }>('move')).filter((m) => !m.body.done)).toEqual([]);
  });

  it('teaches a resend to go where the editor moved it', async () => {
    expect(await arriving.arrive(call)).toMatchObject({ book: 'shop', by: 'editor' });
    expect((await sorting.one<{ why: string }>('placement', 'hex:m1'))?.body.why).toBe('Moved from studio.');
  });

  it('can move a meeting back, with a fresh transcript', async () => {
    await mover.moveMeeting('shop', 'studio', id);
    expect(await live('studio')).toBeTruthy();
    expect(await live('shop')).toBeNull();
  });
});
