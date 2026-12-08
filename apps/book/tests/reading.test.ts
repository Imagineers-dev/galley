// An agent reads only the books its key names; a read-only key reads every book. Checked once, for every tool.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { describe, expect, it } from 'vitest';
import { readingOnlyTheirBooks } from '../lib/mcp/reading';
import { type Caller, mayRead, mayWrite, roleOf } from '../lib/server/keys';
import { presenceIn } from '../lib/server/presence';

type Handler = (args: unknown, extra: unknown) => unknown;

/** A stand-in server that keeps each tool's handler, so a test can call it as the route would. */
function fakeServer() {
  const tools = new Map<string, Handler>();
  const server = { registerTool: (name: string, _config: unknown, handler: Handler) => void tools.set(name, handler), other: 'kept' };
  return { tools, server: readingOnlyTheirBooks(server as unknown as McpServer) };
}

const keyFor = (...books: string[]) => ({ authInfo: { clientId: 'test', extra: { books, mayStart: false } } });
const text = (answer: unknown) => (answer as { content: { text: string }[] }).content[0].text;

const key = (books: string[], more: Partial<Caller> = {}): Caller => ({ who: 'agent:x', books, mayStart: false, ...more });

describe('which books a key reads', () => {
  it('is the books a writer names, or every book for a reader', () => {
    expect(mayRead(key(['a']), 'a')).toBe(true);
    expect(mayRead(key(['a']), 'b')).toBe(false);
    expect(mayRead(key([]), 'b')).toBe(true);
  });
  it('is none for a sorter or a recorder', () => {
    expect(roleOf(key([], { sorts: true }))).toBe('sorter');
    expect(mayRead(key([], { sorts: true }), 'b')).toBe(false);
    expect(mayWrite(key(['b'], { sorts: true }), 'b')).toBe(false);
    expect(roleOf(key([], { who: 'source:hex' }))).toBe('source');
    expect(mayRead(key([], { who: 'source:hex' }), 'b')).toBe(false);
  });
});

describe('every tool', () => {
  const { tools, server } = fakeServer();
  const register = server.registerTool as unknown as (name: string, config: unknown, handler: Handler) => void;
  register('book_read', {}, async () => 'the record');
  register('book_guide', {}, async () => 'the method');
  register('book_start', {}, async () => 'started');
  const call = (tool: string, args: unknown, extra: unknown) => tools.get(tool)!(args, extra);

  it('refuses a book the key does not name, before the tool runs', async () => {
    const answer = await call('book_read', { book: 'other', id: 'project' }, keyFor('mine'));
    expect(text(answer)).toContain('Your key is not for the "other" book.');
  });
  it('runs for a book the key names', async () => {
    expect(await call('book_read', { book: 'mine', id: 'project' }, keyFor('mine'))).toBe('the record');
  });
  it('refuses every book to a sorting key', async () => {
    const sorter = { authInfo: { clientId: 'sorter', extra: { books: [], mayStart: false, sorts: true } } };
    expect(text(await call('book_read', { book: 'mine', id: 'project' }, sorter))).toContain('not for the "mine" book');
  });
  it('runs for any book with a read-only key', async () => {
    expect(await call('book_read', { book: 'other', id: 'project' }, keyFor())).toBe('the record');
  });
  it('hears an agent at work in a book it may write, and never a read-only key or a refused call', async () => {
    await call('book_read', { book: 'heard-here', id: 'project' }, { authInfo: { clientId: 'writer', extra: { books: ['heard-here'] } } });
    await call('book_read', { book: 'heard-here', id: 'project' }, keyFor());
    await call('book_read', { book: 'heard-here', id: 'project' }, { authInfo: { clientId: 'stranger', extra: { books: ['elsewhere'] } } });
    expect(presenceIn('heard-here').map((p) => p.who)).toEqual(['agent:writer']);
  });
  it('runs a tool that names no book', async () => {
    expect(await call('book_guide', {}, keyFor('mine'))).toBe('the method');
  });
  it('lets a key start a book it does not name yet', async () => {
    expect(await call('book_start', { book: 'new-book' }, keyFor('mine'))).toBe('started');
  });
  it('leaves the rest of the server as it was', () => {
    expect((server as unknown as { other: string }).other).toBe('kept');
  });
});

describe('the real MCP server', () => {
  it('still registers tools through the check', () => {
    const server = readingOnlyTheirBooks(new McpServer({ name: 'test', version: '0' }));
    expect(() => server.registerTool('book_read', { description: 'x' }, async () => ({ content: [] }))).not.toThrow();
  });
  it('closes every other way to register', () => {
    const server = readingOnlyTheirBooks(new McpServer({ name: 'test', version: '0' }));
    expect(() => (server.tool as unknown as () => void)()).toThrow(/registerTool/);
    expect(() => (server.registerResource as unknown as () => void)()).toThrow(/registerTool/);
    expect(() => (server.registerPrompt as unknown as () => void)()).toThrow(/registerTool/);
  });
});
