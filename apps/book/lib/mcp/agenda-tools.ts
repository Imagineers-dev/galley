// The editor's plan for the day, for agents: read what the editor means to work on today, and, when the editor asks,
// plan a day or tick an item off. The plan keeps the editor focused; an agent asked for something not on it says so.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { changeAgenda } from '../agenda';
import { dayForAgents, plannedAfter } from '../book/agenda';
import { today } from '../server/clock';
import { Refused } from '../write';
import { load } from './add';
import { as, book, day, run } from './run';

export function registerAgendaTools(server: McpServer) {
  server.registerTool('book_today', {
    description: "What the editor planned to work on in this book today: what is left to do, what is done, what earlier days left unfinished, and the days planned ahead. Work on what is planned. When asked for something that is not on today's plan, say so in one line and ask whether to add it to today or plan it for another day.",
    inputSchema: { book },
  }, ({ book: n }) => run(async () => {
    const now = await load(n);
    const on = today();
    return { ...dayForAgents(now, on), ahead: plannedAfter(now, on).map((d) => ({ day: d.day, toDo: d.items.filter((i) => i.state.is === 'open').map((i) => i.text) })) };
  }));

  server.registerTool('book_plan', {
    description: "Change the editor's plan for a day, only when the editor asks or when you finish an item on it. add: put an item (one line, optionally the work it is about) on today or a day ahead. done: tick an item off (done: false takes it back). move: carry an item to a later day. let-go: take it off. An item of a day that is over can be moved to today or later, marked done, or let go; nothing is ever added to a day that is over. Name an item by its key, from book_today.",
    inputSchema: {
      book, do: z.enum(['add', 'done', 'move', 'let-go']), day: day.optional().describe('The day of the item, YYYY-MM-DD; today when left out'),
      text: z.string().optional().describe('For add: what will be worked on, in one line'), work: z.string().optional().describe('For add: the piece of work it is about, by id'),
      key: z.string().optional().describe('For done, move and let-go: the item'), done: z.boolean().optional(), to: day.optional().describe('For move: the later day'),
    },
  }, ({ book: n, do: act, day: d, text, work, key, done, to }, x) => run(async () => {
    const by = as(x, n);
    const on = today();
    const dayOfItem = d ?? on;
    const need = (v: string | undefined, what: string) => { if (!v) throw new Refused([`${act} needs ${what}.`]); return v; };
    const change = act === 'add' ? { do: act, day: dayOfItem, text: need(text, 'text'), work }
      : act === 'done' ? { do: act, day: dayOfItem, key: need(key, 'key'), done: done ?? true }
      : act === 'move' ? { do: act, day: dayOfItem, key: need(key, 'key'), to: need(to, 'to') }
      : { do: act, day: dayOfItem, key: need(key, 'key') };
    const written = await changeAgenda(n, by, on, change);
    return { changed: written.map((r) => r.id), today: dayForAgents(await load(n), on) };
  }));
}
