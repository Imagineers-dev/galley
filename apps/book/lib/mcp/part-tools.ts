// How a piece of work is broken into parts, and what an agent is doing on it now. Parts are records in the book;
// what an agent is doing is said through lib/doing.ts, kept in the server's memory and shown live to the editor.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { editorPaperOf } from '../book/governing';
import { partsId, partsOf } from '../book/parts';
import type { Part, Parts } from '../book/record-types';
import { doing, movePart, said } from '../doing';
import { writeFrom } from '../write';
import { load } from './add';
import { as, book, run } from './run';

const { work, part: partNumber } = said;
const line = said.line;

export function registerPartTools(server: McpServer) {
  server.registerTool('book_parts', {
    description: "Declare how a piece of work is built, in parts: once its How it gets built is approved, one short title per part in the plan's order and what the editor can try after it; for a small repair with no plan, the steps you will take. Declaring again (the plan changed) keeps the state of every part whose title is unchanged.",
    inputSchema: { book, work, parts: z.array(z.object({ title: z.string().describe('A few words, e.g. "Checked before it reaches you"'), tryIt: z.string().optional().describe('What the editor can try once it is done, in one line') })).min(1) },
  }, ({ book: n, work: workId, parts }, x) => run(async () => {
    const by = as(x, n);
    await writeFrom(n, (now) => {
      const was = (now.get(partsId(workId))?.body as Parts | undefined)?.parts ?? [];
      const kept = (title: string) => was.find((p) => p.title.trim().toLowerCase() === title.trim().toLowerCase());
      const against = editorPaperOf(now, workId, 'plan')?.at;
      const list = parts.map(({ title, tryIt }): Part => {
        const old = kept(title);
        return { title, ...(tryIt ? { tryIt } : {}), state: old?.state ?? 'next', ...(old?.tried ? { tried: old.tried } : {}) };
      });
      return { id: partsId(workId), kind: 'parts', by, replaces: null, body: { work: workId, parts: list, ...(against ? { against } : {}) } };
    });
    return partsOf(await load(n), workId);
  }));

  server.registerTool('book_doing', {
    description: "Say what you are doing now, so the editor sees it live: the piece of work, the part (its number, from book_parts) and one line in plain words. Call it when you start a part, and again whenever what you are doing changes, at least every ten minutes while you work. Naming a part not yet begun marks it under way.",
    inputSchema: { book, work, part: partNumber.optional(), line: line.describe('What you are doing, e.g. "Writing the checks for a missing page"') },
  }, ({ book: n, work: workId, part, line: words }, x) => run(async () => {
    const by = as(x, n);
    return doing(n, { who: by, by }, { work: workId, part, line: words });
  }));

  server.registerTool('book_part_done', {
    description: 'Mark a part of a piece of work done, with what the editor can try now, in one line. Then start the next part with book_doing.',
    inputSchema: { book, work, part: partNumber, tried: line.describe('What the editor can try now, e.g. "Ask for the test skill and watch the line under the message"') },
  }, ({ book: n, work: workId, part, tried }, x) => run(async () => {
    const by = as(x, n);
    await movePart(n, by, workId, part, (p) => ({ ...p, state: 'done', tried }));
    return partsOf(await load(n), workId);
  }));
}
