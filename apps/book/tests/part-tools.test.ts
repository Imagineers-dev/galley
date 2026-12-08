// The part tools on a throwaway database: an agent declares a piece's parts, says what it is doing (shown live, kept in
// memory, and marking the part under way), and marks a part done with what the editor can try.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { throwawayDatabase } from './helpers/db';

type Handler = (args: unknown, extra: unknown) => Promise<{ content: { text: string }[]; isError?: boolean }>;
let db: Awaited<ReturnType<typeof throwawayDatabase>>;
let presence: typeof import('../lib/server/presence');
const tools = new Map<string, Handler>();
const codex = { authInfo: { clientId: 'codex', extra: { books: ['shop'], mayStart: false } } };
const WORK = 'work:pricing/prices';
const call = async (tool: string, args: object, extra: unknown = codex) => {
  const answer = await tools.get(tool)!({ book: 'shop', work: WORK, ...args }, extra);
  return answer.isError ? answer.content[0].text : JSON.parse(answer.content[0].text);
};

beforeAll(async () => {
  db = await throwawayDatabase('book_part_tools');
  const { registerPartTools } = await import('../lib/mcp/part-tools');
  registerPartTools({ registerTool: (n: string, _c: unknown, h: Handler) => void tools.set(n, h) } as unknown as McpServer);
  presence = await import('../lib/server/presence');
  const w = await import('../lib/write');
  const by = 'agent:codex';
  await w.write('shop', { id: 'project', kind: 'project', by, replaces: null, body: { title: 'Shop', forWriter: 'Sells prints.' } });
  await w.write('shop', { id: 'feature:pricing', kind: 'feature', by, replaces: null, body: { title: 'Pricing', slug: 'pricing', forWriter: 'Prices.' } });
  await w.write('shop', { id: WORK, kind: 'work', by, replaces: null, body: { feature: 'feature:pricing', title: 'Prices', slug: 'prices', on: '2026-12-01', state: 'now', summary: 's', origin: { words: 'w', saidOn: '2026-12-01' } } });
}, 60_000);
afterAll(async () => db?.drop());

describe('the part tools', () => {
  it('refuse to say what you are doing on a part before the parts are declared', async () => {
    expect(await call('book_doing', { part: 1, line: 'Starting' })).toMatch(/has no parts yet/);
  });

  it('declare the parts, each not yet begun', async () => {
    const declared = await call('book_parts', { parts: [{ title: 'A price you can see', tryIt: 'Open a print' }, { title: 'Prices that change' }] });
    expect(declared.parts.map((p: { n: number; state: string }) => [p.n, p.state])).toEqual([[1, 'next'], [2, 'next']]);
  });

  it('show what you are doing, and mark the part named under way', async () => {
    expect(await call('book_doing', { part: 1, line: 'Drawing the price under a print' })).toEqual({ shown: true });
    expect(presence.presenceIn('shop')[0]).toMatchObject({ who: 'agent:codex', said: { work: WORK, part: 1, line: 'Drawing the price under a print' } });
    expect((await call('book_parts', { parts: [{ title: 'A price you can see' }, { title: 'Prices that change' }] })).current).toMatchObject({ n: 1 });
  });

  it('keep the state of parts whose title is unchanged when they are declared again', async () => {
    const again = await call('book_parts', { parts: [{ title: 'a price you can see' }, { title: 'Prices in pounds' }, { title: 'Prices that change' }] });
    expect(again.parts.map((p: { state: string }) => p.state)).toEqual(['now', 'next', 'next']);
  });

  it('mark a part done with what you can try, and refuse a part the piece does not have', async () => {
    expect((await call('book_part_done', { part: 1, tried: 'Open any print and read its price' })).done).toBe(1);
    expect(await call('book_part_done', { part: 9, tried: 'x' })).toMatch(/has 3 parts; there is no part 9/);
  });

  it('refuse a piece of work that is not in the book, a book the key does not name, and a piece that was replaced', async () => {
    expect(await call('book_doing', { work: 'work:pricing/none', line: 'x' })).toMatch(/not a piece of work/);
    expect(await call('book_doing', { line: 'x' }, { authInfo: { clientId: 'other', extra: { books: ['elsewhere'] } } })).toMatch(/not for the "shop" book/);
    const w = await import('../lib/write');
    await w.write('shop', { id: 'work:pricing/prices-again', kind: 'work', by: 'agent:codex', replaces: WORK, body: { feature: 'feature:pricing', title: 'Prices', slug: 'prices-again', on: '2026-12-02', state: 'now', summary: 's', origin: { words: 'w', saidOn: '2026-12-02' } } });
    expect(await call('book_doing', { line: 'x' })).toMatch(/was replaced by "work:pricing\/prices-again"/);
  });
});
