// Freeform HTML papers: one scanner numbers the points the editor is approving (<p> and <li> with words of their own,
// outside <figure>, <svg>, <head>, <style> and <script>) and finds the real closing </body> or </html> tag outside
// scripts and comments so html-paper-stamp.ts can stamp matching #pN anchors and the sandbox bridge cleanly. It also
// finds where the head begins (for the house style) and every code block that holds only text (for colouring). Pure.
import type { Paragraph } from './paragraphs';

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
const CLOSES_P = new Set(['address', 'article', 'aside', 'blockquote', 'details', 'div', 'dl', 'fieldset', 'figcaption', 'figure', 'footer', 'form', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hgroup', 'hr', 'main', 'nav', 'ol', 'p', 'pre', 'section', 'table', 'ul']);
const SKIP = new Set(['head', 'style', 'script', 'svg', 'figure', 'template', 'noscript']);
const OWN_STOP = new Set(['p', 'ul', 'ol', 'li', ...SKIP]);

const ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'", nbsp: ' ',
  mdash: '—', ndash: '–', hellip: '…', rarr: '→', larr: '←', harr: '↔',
  ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', middot: '·', bull: '•', times: '×',
};

export function decodeEntities(raw: string): string {
  return raw.replace(/&(#x[0-9a-f]+|#\d+|[a-z0-9]+);/gi, (whole, body: string) => {
    if (body[0] === '#') {
      const code = body[1]?.toLowerCase() === 'x' ? Number.parseInt(body.slice(2), 16) : Number.parseInt(body.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
    }
    return ENTITIES[body.toLowerCase()] ?? whole;
  });
}

type Frame = { tag: string; openStart: number; openEnd: number; skipped: boolean; own: string[] };
// A named entity this scanner cannot decode: a code block holding one is left as written, never coloured wrongly.
const unknownEntity = (text: string) => [...text.matchAll(/&([a-z][a-z0-9]*);/gi)].some(([, name]) => !(name.toLowerCase() in ENTITIES));
export type ScannedHit = Paragraph & { openStart: number; openEnd: number };
/** The inside of a `<pre><code class="language-x">` that holds only text, so it can be coloured in place. */
export type CodeBlock = { start: number; end: number; lang: string };
export type ScannedPaper = {
  hits: ScannedHit[]; words: string[]; code: CodeBlock[];
  /** Where the paper's own head begins: after <head>, else after <html>, else after the doctype, else the start. */
  headStart: number;
  bodyEnd?: number; htmlEnd?: number;
};

const findTagEnd = (html: string, from: number): number => {
  let quote = '';
  for (let i = from; i < html.length; i++) {
    const ch = html[i];
    if (quote) { if (ch === quote) quote = ''; }
    else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '>') return i;
  }
  return -1;
};

const isHidden = (attrs: string) => /\baria-hidden(?:\s*=\s*(?:"true"|'true'|true))?(?=[\s/>]|$)/i.test(attrs);

export function scanHtmlPaper(html: string): ScannedPaper {
  const stack: Frame[] = [];
  const closed: { order: number; openStart: number; openEnd: number; text: string }[] = [];
  const words: string[] = [];
  const code: CodeBlock[] = [];
  let open: (CodeBlock & { plain: boolean }) | undefined;
  let bodyEnd: number | undefined;
  let htmlEnd: number | undefined;
  const starts: { head?: number; html?: number; doctype?: number } = {};
  let seq = 0;

  const finish = (frame: Frame) => {
    if ((frame.tag !== 'p' && frame.tag !== 'li') || frame.skipped) return;
    const text = decodeEntities(frame.own.join('')).replace(/\s+/g, ' ').trim();
    if (text) closed.push({ order: frame.openStart + seq++ * 1e-6, openStart: frame.openStart, openEnd: frame.openEnd, text });
  };
  const pushText = (chunk: string) => {
    if (!chunk) return;
    if (!stack.some((f) => SKIP.has(f.tag) || f.skipped)) words.push(chunk);
    for (let k = stack.length - 1; k >= 0; k--) {
      if (stack[k].tag === 'p' || stack[k].tag === 'li') { stack[k].own.push(chunk); break; }
      if (OWN_STOP.has(stack[k].tag) || stack[k].skipped) break;
    }
  };

  let i = 0;
  while (i < html.length) {
    const lt = html.indexOf('<', i);
    if (lt < 0) { pushText(html.slice(i)); break; }
    pushText(html.slice(i, lt));
    if (open && (html.startsWith('<!', lt) || unknownEntity(html.slice(i, lt)))) open.plain = false;
    if (html.startsWith('<!--', lt)) { const end = html.indexOf('-->', lt + 4); i = end < 0 ? html.length : end + 3; continue; }
    if (html.startsWith('<![CDATA[', lt)) { const end = html.indexOf(']]>', lt + 9); i = end < 0 ? html.length : end + 3; continue; }
    // HTML5 tokenization: `<` starts a tag or declaration only when followed immediately by a letter, `!`, `?`, or `/<letter>`.
    if (!/^(?:[a-z!?]|\/[a-z])/i.test(html.slice(lt + 1, lt + 3))) { pushText('<'); i = lt + 1; continue; }
    const gt = findTagEnd(html, lt + 1);
    if (gt < 0) { pushText(html.slice(lt)); break; }
    const inside = html.slice(lt + 1, gt);
    i = gt + 1;
    if (inside[0] === '!' || inside[0] === '?') {
      if (/^!doctype\b/i.test(inside)) starts.doctype ??= i;
      continue;
    }
    if (inside[0] === '/') {
      const name = /^[a-z][a-z0-9:-]*/i.exec(inside.slice(1))?.[0].toLowerCase();
      if (!name) continue;
      if (name === 'body') bodyEnd = lt;
      if (name === 'html') htmlEnd = lt;
      if ((name === 'code' || name === 'pre') && open) {
        if (open.plain && name === 'code') code.push({ start: open.start, end: lt, lang: open.lang });
        open = undefined;
      } else if (open) open.plain = false;
      const idx = stack.map((f) => f.tag).lastIndexOf(name);
      if (idx >= 0) while (stack.length > idx) finish(stack.pop() as Frame);
      continue;
    }
    const name = /^[a-z][a-z0-9:-]*/i.exec(inside)?.[0].toLowerCase();
    if (!name) continue;
    const trimmed = inside.trimEnd();
    const selfClosing = trimmed.endsWith('/') || VOID.has(name);
    const attrs = trimmed.slice(name.length, trimmed.endsWith('/') ? -1 : undefined);
    if (open) open.plain = false;
    if (name === 'head' || name === 'html') starts[name] ??= i;
    if (name === 'code' && stack.at(-1)?.tag === 'pre' && !stack.some((f) => f.tag === 'template')) {
      const lang = /\blanguage-([\w+#-]+)/.exec(/\bclass\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attrs)?.slice(1).join('') ?? '')?.[1];
      if (lang) open = { start: i, end: i, lang, plain: true };
    }
    if (name === 'br') { pushText(' '); continue; }
    if (CLOSES_P.has(name)) {
      const pIdx = stack.map((f) => f.tag).lastIndexOf('p');
      if (pIdx >= 0 && !stack.slice(pIdx + 1).some((f) => f.tag === 'svg' || f.tag === 'figure')) {
        while (stack.length > pIdx) finish(stack.pop() as Frame);
      }
    }
    if (name === 'li') {
      for (let k = stack.length - 1; k >= 0; k--) {
        if (stack[k].tag === 'ul' || stack[k].tag === 'ol') break;
        if (stack[k].tag === 'li') { while (stack.length > k) finish(stack.pop() as Frame); break; }
      }
    }
    if (name === 'script' || name === 'style') {
      if (!selfClosing) {
        const close = new RegExp(`</${name}\\b[^>]*>`, 'gi');
        close.lastIndex = i;
        const m = close.exec(html);
        i = m ? m.index + m[0].length : html.length;
      }
      continue;
    }
    if (!selfClosing) {
      const parentSkipped = stack.some((f) => f.skipped || SKIP.has(f.tag));
      stack.push({ tag: name, openStart: lt, openEnd: gt + 1, skipped: parentSkipped || SKIP.has(name) || isHidden(attrs), own: [] });
    }
  }
  while (stack.length) finish(stack.pop() as Frame);
  closed.sort((a, b) => a.order - b.order);
  const headStart = starts.head ?? starts.html ?? starts.doctype ?? 0;
  return { hits: closed.map((c, idx) => ({ n: idx + 1, text: c.text, openStart: c.openStart, openEnd: c.openEnd })), words, code, headStart, bodyEnd, htmlEnd };
}

export const htmlParagraphs = (html: string): Paragraph[] => scanHtmlPaper(html).hits.map(({ n, text }) => ({ n, text }));

export const htmlWordCount = (html: string): number =>
  decodeEntities(scanHtmlPaper(html).words.join(' ')).trim().split(/\s+/).filter(Boolean).length;
