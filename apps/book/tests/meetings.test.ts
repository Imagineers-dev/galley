// Keeping a meeting on a throwaway database: its transcript is a document in the Meetings section, the meeting points
// to it, sending it again replaces both, a meeting the book refuses leaves nothing behind, work can begin from a
// meeting, and the Meetings section shows only once a meeting arrives.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { throwawayDatabase } from './helpers/db';

let db: Awaited<ReturnType<typeof throwawayDatabase>>;
let meetings: typeof import('../lib/meetings');
let records: typeof import('../lib/store/records');
let writer: typeof import('../lib/write');
let sections: typeof import('../lib/book/sections');
let views: typeof import('../lib/book/views');

const agent = 'agent:claude';
const call = {
  source: 'hex' as const, sourceId: '1790000500000-1002', title: 'Pricing call', startedAt: '2026-12-01T10:00:00Z', endedAt: '2026-12-01T10:30:00Z',
  people: ['Asha'], summary: 'We chose monthly prices.', chapters: [{ title: 'Prices', at: 0 }, { title: 'Next steps', at: 1500 }],
  turns: [{ at: 0, who: 'You', text: 'Shall we go monthly?' }, { at: 12, who: 'Them', text: 'Yes, monthly.' }],
};

beforeAll(async () => {
  db = await throwawayDatabase('book_meetings');
  meetings = await import('../lib/meetings');
  records = await import('../lib/store/records');
  writer = await import('../lib/write');
  sections = await import('../lib/book/sections');
  views = await import('../lib/book/views');
  await writer.write('shop', { id: 'project', kind: 'project', by: agent, replaces: null, body: { title: 'Shop', forWriter: 'x' } });
  await writer.write('shop', { id: 'feature:pricing', kind: 'feature', by: agent, replaces: null, body: { title: 'Pricing', slug: 'pricing', forWriter: 'f' } });
}, 60_000);
afterAll(async () => db?.drop());

const now = async () => views.currentOf(await records.readCurrent('shop'));

describe('a meeting', () => {
  it('shows no Meetings section before one arrives', async () => {
    expect(sections.sectionsOf(await now()).map((s) => s.slug)).not.toContain('meetings');
  });

  it('is kept with its transcript as a document in the Meetings section', async () => {
    const record = await meetings.keepMeeting('shop', 'repo', call);
    expect(record.id).toBe('meeting:hex:1790000500000-1002');
    const book = await now();
    const words = book.get(String(record.body.transcript));
    expect(words?.body).toMatchObject({ section: 'meetings', written: true, title: 'Pricing call' });
    expect(record.body).not.toHaveProperty('turns');
    expect(sections.sectionsOf(book).map((s) => s.slug)).toContain('meetings');
  });

  it('sent again is one meeting and one transcript, in new versions', async () => {
    await meetings.keepMeeting('shop', 'repo', { ...call, title: 'Pricing call, renamed' });
    const book = await now();
    expect([...book.values()].filter((r) => r.kind === 'meeting')).toHaveLength(1);
    expect([...book.values()].filter((r) => r.kind === 'asset')).toHaveLength(1);
    expect(book.get('meeting:hex:1790000500000-1002')?.body.title).toBe('Pricing call, renamed');
  });

  it('refused, leaves no transcript behind', async () => {
    const before = (await records.readCurrent('shop')).length;
    await expect(meetings.keepMeeting('shop', 'repo', { ...call, sourceId: 'second', chapters: Array.from({ length: 101 }, (_, i) => ({ title: `c${i}`, at: 0 })) })).rejects.toThrow(/at most 100 chapters/);
    await expect(meetings.keepMeeting('shop', 'repo', { ...call, sourceId: '../etc' })).rejects.toThrow(/sourceId/);
    expect((await records.readCurrent('shop')).length).toBe(before);
  });

  it('refuses a transcript over 1 MB in words about meetings', async () => {
    const turns = Array.from({ length: 60 }, (_, i) => ({ at: i, who: 'You', text: 'x'.repeat(19_000) }));
    await expect(meetings.keepMeeting('shop', 'repo', { ...call, sourceId: 'long', turns })).rejects.toThrow(/six hours of talk/);
  });

  it('refuses a chapter past its end, and an end before its start, leaving nothing behind', async () => {
    const before = (await records.readCurrent('shop')).length;
    await expect(meetings.keepMeeting('shop', 'repo', { ...call, sourceId: 'late', chapters: [{ title: 'After', at: 99_999 }] })).rejects.toThrow(/inside the meeting/);
    await expect(meetings.keepMeeting('shop', 'repo', { ...call, sourceId: 'back', endedAt: '2026-12-01T09:00:00Z', chapters: [] })).rejects.toThrow(/ends after it starts/);
    expect((await records.readCurrent('shop')).length).toBe(before);
  });

  it('can be where work began, and only a real meeting can', async () => {
    const work = (origin: unknown, slug: string) => writer.write('shop', {
      id: `work:pricing/${slug}`, kind: 'work', by: agent, replaces: null,
      body: { feature: 'feature:pricing', title: slug, slug, on: '2026-12-01', state: 'next', summary: 's', origin },
    });
    await expect(work({ meeting: 'meeting:hex:1790000500000-1002', at: 12 }, 'monthly-prices')).resolves.toBeTruthy();
    await expect(work({ meeting: 'meeting:hex:nope' }, 'other')).rejects.toThrow(/not a meeting in this book/);
  });

  it('is written by a recorder or agent, never by the editor', async () => {
    await expect(writer.write('shop', { id: 'meeting:hex:x', kind: 'meeting', by: 'editor', replaces: null, body: {} })).rejects.toThrow();
  });
});

describe('a transcript', () => {
  it('reads as whole turns, as Hex writes them, with chapters as headings', async () => {
    const { transcriptText } = await import('../lib/meetings');
    const text = transcriptText({
      ...call, title: 'Sample', chapters: [{ title: 'Opening', at: 0 }, { title: 'Next steps', at: 10 }],
      turns: [
        { at: 2, who: 'You', text: 'Hi, this is a sample meeting regarding' }, { at: 4, who: 'You', text: 'how' },
        { at: 6, who: 'Asha', text: 'Galley?' }, { at: 7, who: 'You', text: 'uses hex' }, { at: 10, who: 'You', text: 'Let us see.' },
      ],
    });
    expect(text).toBe([
      '# Sample', '## Opening', '**You** · 00:02\nHi, this is a sample meeting regarding how', '**Asha** · 00:06\nGalley?',
      '**You** · 00:07\nuses hex', '## Next steps', '**You** · 00:10\nLet us see.',
    ].join('\n\n'));
  });
});
