// book_guide: the method an agent follows, from the running Galley, with what changed since the version it last read.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { GALLEY_VERSION } from '../server/version';
import { DIAGRAM_GUIDE } from './diagram-guide';
import { PAPER_GUIDE } from './paper-guide';
import { SORTING_GUIDE } from '../sorting/sorting-guide';
import { CHANGES, METHOD } from './method';
import { run } from './run';
import { TEMPLATE_KINDS, TEMPLATES } from './templates';

const GUIDES = { papers: PAPER_GUIDE, diagrams: DIAGRAM_GUIDE, sorting: SORTING_GUIDE };

const parts = (v: string) => v.split('.').map((n) => Number.parseInt(n, 10) || 0);

/** Whether version a is newer than b, comparing major, minor and patch. */
export function newer(a: string, b: string): boolean {
  const [x, y] = [parts(a), parts(b)];
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
}

/** The guide as book_guide returns it: the method, its version, and the changes after `since` when one is named. */
export function guide(since?: string) {
  const changes = since ? CHANGES.filter((c) => newer(c.version, since)) : [];
  return { galley: GALLEY_VERSION, method: METHOD, ...(since ? { changesSince: { since, changes } } : {}) };
}

export function registerGuideTools(server: McpServer) {
  server.registerTool(
    'book_guide',
    {
      description: "Call once at the start of every session: how to work in Galley, from the running server, so it is always this version's method. Name since (the Galley version you last read) to see what changed after it.",
      inputSchema: {
        since: z.string().regex(/^\d+\.\d+\.\d+$/).optional().describe('The Galley version you last read the guide at, e.g. 0.1.0'),
        topic: z.enum(['papers', 'diagrams', 'sorting']).optional().describe('A craft guide instead of the method: "papers", how to write for the editor (the words, when to show rather than tell, the house style papers and documents are set in); "diagrams", how to draw an architecture, a flow or a data model in HTML and SVG; "sorting", how the sorting agent files meetings'),
        template: z.enum(TEMPLATE_KINDS).optional().describe('A template to start from instead of the method: what that kind of writing needs and a whole HTML file in the house style. "intent" (Why), "spec" (What you\'ll get), "plan" (How it gets built), "research", "notes"'),
      },
    },
    ({ since, topic, template }) => run(async () => (template
      ? { galley: GALLEY_VERSION, template, ...TEMPLATES[template] }
      : topic
        ? { galley: GALLEY_VERSION, topic, guide: GUIDES[topic] }
        : guide(since))),
  );
}
