// The sorting agent's tools: what waits in Arriving, with every book's outline, and filing a meeting into a book.
// Only a sorting key may call them, and they show nothing of any book but its outline. A book is named `to`, never
// `book`, because a sorting key reads no book (lib/mcp/reading.ts).
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { outlineOf } from '../book/outline';
import { type Rule, sentenceOf } from '../book/sorting-rules';
import { roleOf } from '../server/keys';
import { type Placement, type Waiting, file, unsure, wordsOf } from '../sorting/arrive';
import { all } from '../store/sorting';
import { books } from '../store/records';
import { Refused } from '../write';
import { load } from './add';
import { type Extra, callerIn, run } from './run';

/** About 2,000 words of a meeting's opening: enough to know what it was about. */
const OPENING_CHARACTERS = 12_000;

const sorterOnly = (extra: Extra) => {
  if (roleOf(callerIn(extra)) !== 'sorter') throw new Refused(['Only a sorting key sorts meetings (pnpm key issue agent:<name> --sorts).']);
};

async function waitingForAgent() {
  const waiting = (await all<Waiting>('arrival')).filter((a) => !a.body.guesses && !a.body.conflict);
  return Promise.all(waiting.map(async ({ id, body }) => {
    const opening = (await wordsOf(body)).map((t) => `${t.who}: ${t.text}`).join('\n').slice(0, OPENING_CHARACTERS);
    return { meeting: id, title: body.title, people: body.people ?? [], summary: body.summary ?? null, chapters: body.chapters.map((c) => c.title), opening };
  }));
}

export function registerSortingTools(server: McpServer) {
  server.registerTool('meetings_arriving', {
    description: 'Sorting keys only: the meetings waiting for you, every book\'s outline, the editor\'s rules and recent placements. Read book_guide topic "sorting" first.',
    inputSchema: {},
  }, (_args, extra) => run(async () => {
    sorterOnly(extra);
    const outlines = await Promise.all((await books()).map(async (b) => outlineOf(b.book, await load(b.book))));
    const rules = (await all<Rule>('rule')).map((r) => sentenceOf(r.body));
    const placements = (await all<Placement>('placement')).slice(0, 50).map((p) => ({ title: p.body.title, book: p.body.book, by: p.body.by, why: p.body.why }));
    return { waiting: await waitingForAgent(), books: outlines, rules, placements };
  }));

  server.registerTool('meeting_file', {
    description: 'Sorting keys only: file a waiting meeting into the book it was about (to, why), or leave it for the editor (unsure, guesses).',
    inputSchema: {
      meeting: z.string().describe('The waiting meeting, as meetings_arriving names it'),
      to: z.string().optional().describe('The book to file it in'),
      why: z.string().max(300).optional().describe('One plain sentence a person can check'),
      unsure: z.boolean().optional(),
      guesses: z.array(z.object({ book: z.string(), why: z.string().max(300) })).max(3).optional(),
    },
  }, ({ meeting, to, why, unsure: notSure, guesses }, extra) => run(async () => {
    sorterOnly(extra);
    if (notSure) return (await unsure(meeting, guesses ?? []), { left: meeting, for: 'the editor' });
    if (!to || !why) throw new Refused(['Name the book (to) and why, or say unsure with your guesses.']);
    if (!(await books()).some((b) => b.book === to)) throw new Refused([`"${to}" is not a book.`]);
    return file(meeting, to, 'agent', why);
  }));
}
