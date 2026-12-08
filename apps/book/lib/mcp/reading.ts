// Which books an agent may read, checked once for every tool. The route hands the tools a server whose registerTool
// wraps each handler: a call that names a book its key does not cover is refused before the tool runs. The other ways
// to register (server.tool, prompts, resources) are closed, so nothing added later can go around the check. A
// read-only key, which names no book, still reads every book. A call from an agent that may write the book is also
// how the book hears that the agent is at work (lib/server/presence.ts).
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { heard } from '../server/presence';
import { mayWrite } from '../server/keys';
import { type Extra, callerIn, mayReadBook, notYourBook, run } from './run';

type Handler = (args: unknown, extra: Extra) => unknown;

/** Tools whose `book` names a book that does not exist yet: starting one is checked by `starting()` instead. */
const MAKES_A_BOOK = new Set(['book_start']);

/** Registering any other way would skip the check. */
const CLOSED = new Set(['tool', 'registerPrompt', 'registerResource', 'prompt', 'resource']);

/** The book a tool call names, if it names one. */
const bookOf = (args: unknown): string | null => {
  const book = (args as { book?: unknown } | null)?.book;
  return typeof book === 'string' ? book : null;
};

/** The same server, with every tool refusing a book its caller may not read. */
export function readingOnlyTheirBooks(server: McpServer): McpServer {
  const register = server.registerTool.bind(server) as (...a: unknown[]) => unknown;
  const guarded = (name: string, ...rest: unknown[]) => {
    const handler = rest[rest.length - 1] as Handler;
    const check: Handler = (args, extra) => {
      const book = bookOf(args);
      if (book === null || MAKES_A_BOOK.has(name)) return handler(args, extra);
      if (mayReadBook(extra, book)) {
        // An agent that may write the book is heard working in it; a read-only key reads every book and works in none.
        const caller = callerIn(extra);
        if (mayWrite(caller, book)) heard(book, caller.who);
        return handler(args, extra);
      }
      return run(async () => {
        throw notYourBook(book);
      });
    };
    return register(name, ...rest.slice(0, -1), check);
  };
  const closed = (key: string) => () => {
    throw new Error(`Register tools with registerTool, not ${key}: only it checks which books the caller may read.`);
  };
  return new Proxy(server, {
    get: (target, key, receiver) => {
      if (key === 'registerTool') return guarded;
      if (typeof key === 'string' && CLOSED.has(key)) return closed(key);
      return Reflect.get(target, key, receiver);
    },
  });
}
