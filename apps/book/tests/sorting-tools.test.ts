// The sorting agent's tools on a throwaway database: only a sorting key may use them; it sees each waiting meeting,
// every book's outline and the rules, and no book's records; it files, or leaves a meeting for the editor.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { throwawayDatabase } from './helpers/db';

type Handler = (args: unknown, extra: unknown) => Promise<{ content: { text: string }[]; isError?: boolean }>;
let db: Awaited<ReturnType<typeof throwawayDatabase>>;
const tools = new Map<string, Handler>();
const sorter = { authInfo: { clientId: 'sorter', extra: { books: [], mayStart: false, sorts: true } } };
const writer = { authInfo: { clientId: 'claude', extra: { books: ['shop'], mayStart: false } } };
const call = async (tool: string, args: unknown, extra: unknown) => {
  const answer = await tools.get(tool)!(args, extra);
  return answer.isError ? answer.content[0].text : JSON.parse(answer.content[0].text);
};

beforeAll(async () => {
  db = await throwawayDatabase('book_sorting_tools');
  const { registerSortingTools } = await import('../lib/mcp/sorting-tools');
  registerSortingTools({ registerTool: (n: string, _c: unknown, h: Handler) => void tools.set(n, h) } as unknown as McpServer);
  const w = await import('../lib/write');
  await w.write('shop', { id: 'project', kind: 'project', by: 'agent:claude', replaces: null, body: { title: 'Shop', forWriter: 'Sells prints.' } });
  await w.write('shop', { id: 'feature:pricing', kind: 'feature', by: 'agent:claude', replaces: null, body: { title: 'Pricing', slug: 'pricing', forWriter: 'Prices.' } });
  const { arrive } = await import('../lib/sorting/arrive');
  await arrive({ source: 'hex', sourceId: 'm1', title: 'Price call', startedAt: '2026-12-01T10:00:00Z', endedAt: '2026-12-01T10:30:00Z', chapters: [], turns: [{ at: 0, who: 'You', text: 'New prices for prints.' }] });
}, 60_000);
afterAll(async () => db?.drop());

describe('the sorting tools', () => {
  it('refuse any key that does not sort', async () => {
    expect(await call('meetings_arriving', {}, writer)).toMatch(/Only a sorting key/);
  });
  it('show the waiting meeting with every book\'s outline, and nothing more of a book', async () => {
    const seen = await call('meetings_arriving', {}, sorter);
    expect(seen.waiting).toEqual([expect.objectContaining({ meeting: 'hex:m1', opening: 'You: New prices for prints.' })]);
    expect(seen.books).toEqual([{ book: 'shop', title: 'Shop', about: 'Sells prints.', features: [{ title: 'Pricing', about: 'Prices.' }] }]);
  });
  it('file a meeting into a book that exists, saying why', async () => {
    expect(await call('meeting_file', { meeting: 'hex:m1', to: 'nowhere', why: 'x' }, sorter)).toMatch(/not a book/);
    expect(await call('meeting_file', { meeting: 'hex:m1', to: 'shop', why: 'It is about print prices.' }, sorter)).toMatchObject({ book: 'shop', by: 'agent' });
    expect((await call('meetings_arriving', {}, sorter)).waiting).toEqual([]);
  });
});
