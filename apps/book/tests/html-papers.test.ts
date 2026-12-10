// Visual HTML papers: default in book_write_paper, numbered on <p> and <li> outside <figure> and <svg>, held to the
// same citation and test rules as Markdown, previewed cleanly in the inbox, and served in a strict sandboxed frame.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { explain } from '../lib/book/explain';
import { PAPER_FRAME_CSP } from '../lib/book/file-types';
import { effectiveStatus, governingPaper } from '../lib/book/governing';
import { stampHtmlPaper } from '../lib/book/html-paper-stamp';
import { messagesOf } from '../lib/book/inbox';
import { paragraphs } from '../lib/book/paragraphs';
import { briefPapers, lineCoverage } from '../lib/book/testing';
import { type BookRecord, PAPER_TEXT_LIMIT, ids, paperFormat } from '../lib/book/types';
import { type Current, current, paperMinutes } from '../lib/book/views';
import { registerGuideTools } from '../lib/mcp/guide-tools';
import { registerWriteTools } from '../lib/mcp/write-tools';
import { refusals } from '../lib/rules/check';

const state = vi.hoisted(() => ({
  now: new Map() as Current, asOf: null as string | null, history: [] as BookRecord[],
  theme: undefined as string | undefined, written: [] as { id: string; kind: string; body: Record<string, unknown> }[],
}));
vi.mock('../lib/load', () => ({ loadBook: async () => ({ now: state.now, asOf: state.asOf, days: [] }) }));
vi.mock('../lib/store/records', () => ({ readHistory: async (_b: string, id: string) => state.history.filter((r) => r.id === id), readCurrent: async () => [], books: async () => [] }));
vi.mock('next/headers', () => ({ cookies: async () => ({ get: (n: string) => (n === 'book_theme' && state.theme ? { value: state.theme } : undefined) }) }));
vi.mock('../lib/mcp/add', () => ({
  add: async (_b: string, kind: string, id: string, _by: string, body: Record<string, unknown>) => (state.written.push({ id, kind, body }), { id, kind, body }),
  revise: vi.fn(), load: async () => state.now,
}));

const { GET } = await import('../app/[book]/paper-frame/[...paper]/route');

type Handler = (args: Record<string, unknown>, extra: unknown) => Promise<{ content: { text: string }[] }>;
function toolsOf(register: (s: McpServer) => void) {
  const map = new Map<string, Handler>();
  const server = new McpServer({ name: 'test', version: '0' });
  const orig = server.registerTool.bind(server);
  server.registerTool = ((name: string, config: unknown, cb: Handler) => {
    map.set(name, async (args, extra) => {
      const schema = (config as { inputSchema?: Record<string, { parse: (v: unknown) => unknown }> }).inputSchema ?? {};
      const parsed = Object.fromEntries(Object.entries(schema).map(([k, z]) => [k, z.parse(args[k])]));
      return cb(parsed, extra);
    });
    return orig(name, config as never, cb as never);
  }) as typeof server.registerTool;
  register(server);
  return map;
}

const sampleHtml = `<!doctype html><html><head><title>Ignored</title>
<style>${'.card { border: 1px solid #ccc; } '.repeat(120)}</style>
<script>const tpl = "<p>Inside script</p></body>";</script></head><body>
<p id="old" data-part="1" data-gaps="0" title="The id='old' row">First point &mdash; clear<br>and direct &#x2192; < 50ms when a < b and c > d.</p>
<figure><p>Mockup button</p><ul><li>Fake menu</li></ul><svg viewBox="0 0 1600 900"><text>Node</text></svg></figure>
<div aria-hidden="true"><p>Decorative</p></div>
<ul>
  <li>Run the migration.<ul><li>Creates the table.</li></ul></li>
  <li><p>Wrapped item.</p></li>
</ul>
<p><svg viewBox="0 0 16 16"><title>tick</title></svg></p>
<p><svg viewBox="0 0 16 16"><title>tick</title></svg> Keeps legacy Markdown.</p>
</body></html>`;

let tick = 0;
const nextAt = () => new Date(Date.UTC(2026, 11, 10, 9, 0, tick++)).toISOString();
const rec = (id: string, kind: BookRecord['kind'], body: object, by = 'agent:claude', at = nextAt()): BookRecord =>
  ({ book: 'b', id, kind, by, at, replaces: null, body: body as Record<string, unknown> });
const propose = (id: string, kind: BookRecord['kind'], body: object, by = 'agent:claude') =>
  ({ id, kind, by, replaces: null, body: body as Record<string, unknown> });

describe('HTML paragraph numbering and stamping', () => {
  it('numbers <p> and <li> with own words, skipping figures, SVGs, scripts, styles and decorative blocks', () => {
    expect(paragraphs(sampleHtml, 'html')).toEqual([
      { n: 1, text: 'First point — clear and direct → < 50ms when a < b and c > d.' },
      { n: 2, text: 'Run the migration.' },
      { n: 3, text: 'Creates the table.' },
      { n: 4, text: 'Wrapped item.' },
      { n: 5, text: 'Keeps legacy Markdown.' },
    ]);
  });

  it('stamps matching #pN anchors, gap flags and theme without corrupting data-part, scripts or SVG viewBox', () => {
    const stamped = stampHtmlPaper(sampleHtml, { gaps: new Set([2, 4]), theme: 'dark' });
    expect(stamped).toContain('<p data-part="1" data-gaps="0" title="The id=\'old\' row" id="p1" data-p="¶1">First point');
    expect(stamped).not.toContain('id="old"');
    expect(stamped).toContain('<li id="p2" data-p="¶2" data-gap="true">Run the migration.');
    expect(stamped).toContain('<li id="p3" data-p="¶3">Creates the table.');
    expect(stamped).toContain('<p id="p4" data-p="¶4" data-gap="true">Wrapped item.</p>');
    expect(stamped).toContain('<svg viewBox="0 0 1600 900">');
    expect(stamped).toContain('const tpl = "<p>Inside script</p></body>";</script>');
    expect(stamped.indexOf('<style data-galley>')).toBeGreaterThan(stamped.lastIndexOf('Keeps legacy Markdown.'));
    expect(stamped).toContain(':root { color-scheme: dark; }');
  });

  it('counts prose words for reading time rather than CSS or SVG markup', () => {
    expect(paperMinutes({ format: 'html', text: sampleHtml })).toBe(1);
    expect(paperFormat({})).toBe('markdown');
  });
});

describe('rules, views and frame route for HTML papers', () => {
  const feature = 'feature:papers';
  const work = ids.work('papers', 'visual');
  const featureSpec = ids.featurePaper(feature, 'spec', 'editor');
  const workIntent = ids.paper(work, 'intent', 'editor');

  const baseRecords = () => [
    rec('project', 'project', { title: 'Galley', forWriter: 'x' }, 'agent:claude', '2026-12-10T08:00:00.000Z'),
    rec(feature, 'feature', { title: 'Papers', slug: 'papers', forWriter: 'x' }, 'agent:claude', '2026-12-10T08:00:01.000Z'),
    rec(work, 'work', { feature, title: 'Visual', slug: 'visual', on: '2026-12-10', state: 'now', summary: 's', origin: { words: 'w', saidOn: '2026-12-10' } }, 'agent:claude', '2026-12-10T08:00:02.000Z'),
  ];

  beforeEach(() => {
    state.written = [];
    state.asOf = null;
    state.theme = 'light';
  });

  it('refuses 0-paragraph HTML, HTML agents translations, and oversized papers', () => {
    const now = current(baseRecords());
    expect(refusals(now, propose(workIntent, 'paper', { work, kind: 'intent', for: 'editor', format: 'html', text: '<div>Only a div</div><figure><p>Mock</p></figure>' })).join()).toMatch(/<p> or <li>/);
    const withHtml = current([...baseRecords(), rec(workIntent, 'paper', { work, kind: 'intent', for: 'editor', format: 'html', text: '<p>Why.</p>' }, 'agent:claude', '2026-12-10T08:01:00.000Z'), rec('approval:1', 'approval', { paper: workIntent, verdict: 'approved', paperAt: '2026-12-10T08:01:00.000Z' }, 'editor', '2026-12-10T08:02:00.000Z')]);
    expect(refusals(withHtml, propose(ids.paper(work, 'intent', 'agents'), 'paper', { work, kind: 'intent', for: 'agents', format: 'html', text: '<p>Do [¶1]</p>', against: '2026-12-10T08:01:00.000Z' })).join()).toMatch(/Markdown/);
    const huge = `<p>${'a'.repeat(PAPER_TEXT_LIMIT)}</p>`;
    expect(refusals(now, propose(workIntent, 'paper', { work, kind: 'intent', for: 'editor', format: 'html', text: huge })).join()).toMatch(/256 KB/);
  });

  it('drives coverage, tests, explain and inbox previews cleanly from an HTML paper', () => {
    const v1 = rec(featureSpec, 'paper', { feature, kind: 'spec', for: 'editor', format: 'html', text: '<p>Old.</p>' }, 'agent:claude', '2026-12-09T08:00:00.000Z');
    const v2 = rec(featureSpec, 'paper', { feature, kind: 'spec', for: 'editor', format: 'html', text: sampleHtml }, 'agent:claude', '2026-12-10T08:05:00.000Z');
    const plan = rec(ids.featurePaper(feature, 'plan', 'editor'), 'paper', { feature, kind: 'plan', for: 'editor', format: 'html', text: '<p>Slice one.</p>' }, 'agent:claude', '2026-12-10T08:05:01.000Z');
    const intent = rec(workIntent, 'paper', { work, kind: 'intent', for: 'editor', format: 'html', text: sampleHtml }, 'agent:claude', '2026-12-10T08:05:02.000Z');
    const records = [
      ...baseRecords(), v1, v2, plan, intent,
      rec('approval:s', 'approval', { paper: featureSpec, verdict: 'approved', paperAt: v2.at }, 'editor', '2026-12-10T08:06:00.000Z'),
      rec('approval:p', 'approval', { paper: plan.id, verdict: 'approved', paperAt: plan.at }, 'editor', '2026-12-10T08:06:01.000Z'),
      rec(ids.paper(work, 'spec', 'agents'), 'paper', { work, kind: 'spec', for: 'agents', text: '- Migration [¶2, ¶3]', against: v2.at }, 'agent:claude', '2026-12-10T08:07:00.000Z'),
      rec(ids.paper(work, 'plan', 'agents'), 'paper', { work, kind: 'plan', for: 'agents', text: '- Build slice [¶1]', against: plan.at }, 'agent:claude', '2026-12-10T08:07:01.000Z'),
    ];
    const now = current(records);
    expect(effectiveStatus(governingPaper(now, work, 'spec'))).toBe('approved');
    expect(briefPapers(now, work).find((p) => p.kind === 'spec')).toMatchObject({ format: 'html', editorLines: expect.arrayContaining(['¶2 Run the migration.']) });
    expect(lineCoverage(now, work, ['spec']).map((l) => l.ref)).toEqual(['spec¶2', 'spec¶3']);
    expect(refusals(now, propose('test:bad', 'test', { work, title: 't', proves: ['spec¶9'], level: 'unit', runs: 'vitest' }))[0]).toMatch(/¶1 to ¶5/);
    expect(explain(now, feature)?.story[0].why).toBe('First point — clear and direct → < 50ms when a < b and c > d.');

    // Rewritten waiting feature paper keeps its note separate and previews plain words in the inbox.
    const rewritten = current([...baseRecords(), v1, rec(featureSpec, 'paper', { feature, kind: 'spec', for: 'editor', format: 'html', text: sampleHtml }, 'agent:claude', '2026-12-10T09:00:00.000Z')]);
    const msg = messagesOf('b', rewritten, 'editor', '2026-12-10').find((m) => m.id === featureSpec);
    expect(msg?.paper).toMatchObject({ id: featureSpec, format: 'html', note: '**This paper has new words.** 1 piece of unfinished work relies on it.' });
    expect(msg?.text).toContain('First point — clear and direct → < 50ms when a < b and c > d.');
    expect(msg?.text).not.toContain('<!doctype html>');
  });

  it('defaults book_write_paper to html, serves topic "papers", and pins paper-frame to version v', async () => {
    const writeTools = toolsOf(registerWriteTools);
    const guideTools = toolsOf(registerGuideTools);
    const key = { authInfo: { clientId: 'claude', extra: { books: ['b'], mayStart: false } } };
    await writeTools.get('book_write_paper')!({ book: 'b', work, kind: 'spec', for: 'editor', text: '<p>Default HTML.</p>' }, key);
    await writeTools.get('book_write_paper')!({ book: 'b', work, kind: 'plan', for: 'editor', format: 'markdown', text: 'Plain markdown.' }, key);
    expect(state.written[0].body.format).toBe('html');
    expect(state.written[1].body.format).toBe('markdown');
    const paperGuide = JSON.parse((await guideTools.get('book_guide')!({ topic: 'papers' }, key)).content[0].text);
    expect(paperGuide.guide).toContain('<figure>');

    const v1 = rec(workIntent, 'paper', { work, kind: 'intent', for: 'editor', format: 'html', text: '<p>Version one.</p>' }, 'agent:claude', '2026-12-09T10:00:00.000Z');
    const v2 = rec(workIntent, 'paper', { work, kind: 'intent', for: 'editor', format: 'html', text: '<p>Version two.</p><p>Uncovered.</p>' }, 'agent:claude', '2026-12-10T10:00:00.000Z');
    const agents = rec(ids.paper(work, 'intent', 'agents'), 'paper', { work, kind: 'intent', for: 'agents', text: 'Covers first [¶1]', against: v2.at }, 'agent:claude', '2026-12-10T10:01:00.000Z');
    state.history = [v1, v2];
    state.now = current([...baseRecords(), v1, v2, agents]);

    const res2 = await GET(new Request(`http://127.0.0.1:3300/b/paper-frame/papers/visual/intent/editor?v=${encodeURIComponent(v2.at)}`), {
      params: Promise.resolve({ book: 'b', paper: ['papers', 'visual', 'intent', 'editor'] }),
    });
    expect(res2.status).toBe(200);
    expect(res2.headers.get('Content-Security-Policy')).toBe(PAPER_FRAME_CSP);
    const body2 = await res2.text();
    expect(body2).toContain('<p id="p1" data-p="¶1">Version two.</p>');
    expect(body2).toContain('<p id="p2" data-p="¶2" data-gap="true">Uncovered.</p>');
    expect(body2).toContain(':root { color-scheme: light; }');

    const res1 = await GET(new Request(`http://127.0.0.1:3300/b/paper-frame/papers/visual/intent/editor?v=${encodeURIComponent(v1.at)}`), {
      params: Promise.resolve({ book: 'b', paper: ['papers', 'visual', 'intent', 'editor'] }),
    });
    expect(await res1.text()).toContain('Version one.');

    state.asOf = '2026-12-09';
    const blocked = await GET(new Request(`http://127.0.0.1:3300/b/paper-frame/papers/visual/intent/editor?v=${encodeURIComponent(v2.at)}`), {
      params: Promise.resolve({ book: 'b', paper: ['papers', 'visual', 'intent', 'editor'] }),
    });
    expect(blocked.status).toBe(404);

    state.asOf = null;
    state.now = current([...baseRecords(), v2, rec(work, 'work', { feature, title: 'Visual', slug: 'visual', on: '2026-12-10', state: 'now', summary: 's', origin: { words: 'w', saidOn: '2026-12-10' }, withdrawn: { reason: 'gone' } })]);
    const withdrawnRes = await GET(new Request(`http://127.0.0.1:3300/b/paper-frame/papers/visual/intent/editor?v=${encodeURIComponent(v2.at)}`), {
      params: Promise.resolve({ book: 'b', paper: ['papers', 'visual', 'intent', 'editor'] }),
    });
    expect(withdrawnRes.status).toBe(404);
  });
});
