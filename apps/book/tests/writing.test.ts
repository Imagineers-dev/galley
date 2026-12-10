// The house style for writing (app/styles/writing.css): one file, at no weight, with the frame's copy kept current,
// its components the ones documents may keep and the paper guide names, and its code colours readable.
import { describe, expect, it } from 'vitest';
import { WRITING_CLASSES } from '../lib/book/html';
import { WRITING_FRAME_CSS } from '../lib/book/writing-frame.generated';
import { writingFrameCss, writingFrameModule } from '../lib/book/writing-frame';
import { PAPER_GUIDE } from '../lib/mcp/paper-guide';
import { read, withoutComments } from './helpers/source';

const writing = withoutComments(read('app/styles/writing.css'));
const tokens = read('app/styles/tokens.css');

/** Every selector in a stylesheet, split on the commas that are not inside brackets. */
function selectors(css: string): string[] {
  const out: string[] = [];
  for (const [, head] of css.replace(/@media[^{]*\{/g, '').matchAll(/([^{}]+)\{[^{}]*\}/g)) {
    let depth = 0;
    let from = 0;
    for (let i = 0; i <= head.length; i++) {
      const ch = head[i];
      if (ch === '(') depth++;
      if (ch === ')') depth--;
      if ((ch === ',' && depth === 0) || i === head.length) { out.push(head.slice(from, i).trim()); from = i + 1; }
    }
  }
  return out.filter(Boolean);
}

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const pair = (name: string) => {
  const m = new RegExp(`${name}:\\s*light-dark\\((#[0-9A-Fa-f]{6}),\\s*(#[0-9A-Fa-f]{6})\\)`).exec(tokens);
  if (!m) throw new Error(`${name} is not a day/night pair`);
  return { day: m[1], night: m[2] };
};

describe('the house style for writing', () => {
  it('gives every rule no weight: each selector is one whole :where() under .writing, then at most a pseudo-element', () => {
    /** Where the bracket opened at `open` closes. */
    const closes = (s: string, open: number) => {
      let depth = 0;
      for (let i = open; i < s.length; i++) if ((depth += s[i] === '(' ? 1 : s[i] === ')' ? -1 : 0) === 0) return i;
      return -1;
    };
    // A pseudo-element inside :where() makes the browser drop the whole rule, so it must come after.
    const weighty = selectors(writing).filter((s) => {
      const end = closes(s, 6);
      return !/^:where\(\.writing(?![\w-])/.test(s) || !/^(::[a-z-]+)?$/.test(s.slice(end + 1)) || s.slice(0, end).includes('::');
    });
    expect(weighty).toEqual([]);
  });

  it('keeps the frame\'s copy current: run pnpm writing-frame after changing the tokens or writing.css', () => {
    const css = writingFrameCss(tokens, read('app/styles/writing.css'));
    expect(read('lib/book/writing-frame.generated.ts')).toBe(writingFrameModule(css));
    expect(WRITING_FRAME_CSS).toBe(css);
  });

  it('gives the frame only no-weight rules, the tokens it uses, and a light stylesheet', () => {
    expect(WRITING_FRAME_CSS).not.toContain('.writing');
    expect(WRITING_FRAME_CSS).toContain('--code-keyword:');
    expect(WRITING_FRAME_CSS).toContain('--font-literata:');
    expect(WRITING_FRAME_CSS).not.toContain('--canvas');
    expect(WRITING_FRAME_CSS.length).toBeLessThan(16 * 1024);
  });

  it('has exactly the components documents keep and the paper guide names', () => {
    const own = new Set([...writing.matchAll(/\.([a-z][\w-]*)/g)].map((m) => m[1]).filter((c) => c !== 'writing' && c !== 'link-domain' && !c.startsWith('hljs') && c !== 'class_'));
    expect([...own].sort()).toEqual([...WRITING_CLASSES].sort());
    for (const c of WRITING_CLASSES) expect(PAPER_GUIDE).toContain(`\`${c}\``);
  });

  it('colours code at 5.5:1 or more on the well it sits in, by day and by night', () => {
    const sunk = pair('--sunk');
    for (const name of ['--code-keyword', '--code-string', '--code-number', '--code-type', '--code-attr', '--ink-3']) {
      const c = pair(name);
      expect(contrast(c.day, sunk.day), `${name} by day`).toBeGreaterThanOrEqual(5.5);
      expect(contrast(c.night, sunk.night), `${name} by night`).toBeGreaterThanOrEqual(5.5);
    }
  });
});
