// The templates agents start from: served by book_guide({ template }), each a paper or document the book accepts,
// built only from the house style, with lines the editor can cite, and nothing a document would lose.
import { describe, expect, it } from 'vitest';
import { readableHtml, WRITING_CLASSES } from '../lib/book/html';
import { htmlParagraphs } from '../lib/book/html-paper';
import { PAPER_TEXT_LIMIT } from '../lib/book/types';
import { WRITING_FRAME_CSS } from '../lib/book/writing-frame.generated';
import { registerGuideTools } from '../lib/mcp/guide-tools';
import { PAPER_GUIDE } from '../lib/mcp/paper-guide';
import { TEMPLATE_KINDS, TEMPLATES } from '../lib/mcp/templates';

type Handler = (args: Record<string, unknown>) => Promise<{ content: { text: string }[] }>;
const guideTool = () => {
  let handler: Handler | undefined;
  registerGuideTools({ registerTool: (_name: string, _meta: unknown, h: Handler) => { handler = h; } } as never);
  return handler as Handler;
};

const classesOf = (html: string) => [...html.matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1].split(/\s+/)).filter(Boolean);
const bodyOf = (html: string) => html.replace(/<style>[\s\S]*?<\/style>/, '');

describe('the templates', () => {
  it('are served by book_guide with what the kind needs and a whole file', async () => {
    const tool = guideTool();
    for (const kind of TEMPLATE_KINDS) {
      const served = JSON.parse((await tool({ template: kind })).content[0].text);
      expect(served.template).toBe(kind);
      expect(served.guidance.length).toBeGreaterThan(200);
      expect(served.html.startsWith('<!doctype html>')).toBe(true);
    }
  });

  it('are papers and documents the book accepts, each with lines to cite', () => {
    for (const [kind, t] of Object.entries(TEMPLATES)) {
      expect(Buffer.byteLength(t.html, 'utf8'), kind).toBeLessThan(PAPER_TEXT_LIMIT);
      expect(htmlParagraphs(t.html).length, kind).toBeGreaterThanOrEqual(4);
      expect(t.html, kind).toMatch(/<title>[^<]+<\/title>/);
      expect(t.html, kind).toContain('class="lede"');
    }
  });

  it('use only the house classes outside a mockup\'s own style', () => {
    for (const [kind, t] of Object.entries(TEMPLATES)) {
      const own = new Set(t.html.match(/<style>[\s\S]*?<\/style>/)?.[0].match(/\.([a-z][\w-]*)/g)?.map((c) => c.slice(1)) ?? []);
      expect(classesOf(bodyOf(t.html)).filter((c) => !WRITING_CLASSES.includes(c) && !own.has(c) && !c.startsWith('language-')), kind).toEqual([]);
    }
  });

  it('name only colours the frame defines, in the templates and the paper guide', () => {
    const defined = new Set([...WRITING_FRAME_CSS.matchAll(/(--[\w-]+):/g)].map((m) => m[1]));
    const used = [PAPER_GUIDE, ...Object.values(TEMPLATES).map((t) => t.html)].flatMap((s) => [...s.matchAll(/var\((--[\w-]+)\)/g)].map((m) => m[1]));
    expect(used.filter((v) => !defined.has(v))).toEqual([]);
  });

  it('lose nothing when written as documents: research and notes keep every class', () => {
    for (const kind of ['research', 'notes'] as const) {
      const html = TEMPLATES[kind].html;
      expect(html).not.toMatch(/<svg|<style/);
      expect(classesOf(readableHtml(html)).filter((c) => c !== 'table').sort()).toEqual(classesOf(html).filter((c) => c !== 'table').sort());
    }
  });
});
