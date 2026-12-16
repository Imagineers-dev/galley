// Turns an HTML paper or written document into clean, token-efficient Markdown so an agent or LLM can read the
// content directly without CSS or tag noise, while keeping the original HTML file right beside it. Pure.
import { decodeEntities } from './html-paper';

const SKIP = new Set(['head', 'style', 'script', 'svg', 'figure', 'template', 'noscript']);
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
const HEADING = /^h([1-6])$/;

const attr = (attrs: string, name: string): string | undefined => {
  const m = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(attrs);
  return m ? decodeEntities(m[1] ?? m[2] ?? m[3] ?? '') : undefined;
};

const isHidden = (attrs: string) => /\baria-hidden(?:\s*=\s*(?:"true"|'true'|true))?(?=[\s/>]|$)/i.test(attrs);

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

/** Converts an HTML document to clean Markdown, skipping styles, scripts, SVGs, figures, and hidden elements. */
export function htmlToMarkdown(html: string): string {
  const out: string[] = [];
  const skipStack: string[] = [];
  let inPre = false;
  let inCode = false;
  let inBlockquote = false;
  let linkHref: string | undefined;
  let linkText: string[] = [];
  let tableRow: string[] = [];
  let tableRows: string[][] = [];

  const push = (text: string) => {
    if (skipStack.length) return;
    if (linkHref !== undefined) { linkText.push(text); return; }
    if (tableRow.length) { tableRow[tableRow.length - 1] += text; return; }
    out.push(text);
  };

  const flushTable = () => {
    if (!tableRows.length) return;
    const cols = Math.max(...tableRows.map((r) => r.length));
    const pad = (r: string[]) => Array.from({ length: cols }, (_, idx) => (r[idx] ?? '').replace(/\s+/g, ' ').replace(/\|/g, '\\|').trim());
    const [head, ...rest] = tableRows.map(pad);
    out.push('\n\n', `| ${head.join(' | ')} |\n`, `| ${head.map(() => '---').join(' | ')} |\n`);
    for (const r of rest) out.push(`| ${r.join(' | ')} |\n`);
    out.push('\n');
    tableRows = [];
  };

  let i = 0;
  while (i < html.length) {
    const lt = html.indexOf('<', i);
    if (lt < 0) { push(inPre ? decodeEntities(html.slice(i)) : decodeEntities(html.slice(i)).replace(/\s+/g, ' ')); break; }
    const chunk = html.slice(i, lt);
    if (chunk) push(inPre ? decodeEntities(chunk) : decodeEntities(chunk).replace(/\s+/g, ' '));
    if (html.startsWith('<!--', lt)) { const end = html.indexOf('-->', lt + 4); i = end < 0 ? html.length : end + 3; continue; }
    if (html.startsWith('<![CDATA[', lt)) { const end = html.indexOf(']]>', lt + 9); i = end < 0 ? html.length : end + 3; continue; }
    if (!/^(?:[a-z!?]|\/[a-z])/i.test(html.slice(lt + 1, lt + 3))) { push('<'); i = lt + 1; continue; }
    const gt = findTagEnd(html, lt + 1);
    if (gt < 0) break;
    const inside = html.slice(lt + 1, gt);
    i = gt + 1;
    if (inside[0] === '!' || inside[0] === '?') continue;

    if (inside[0] === '/') {
      const name = /^[a-z][a-z0-9:-]*/i.exec(inside.slice(1))?.[0].toLowerCase();
      if (!name) continue;
      if (skipStack.length) {
        if (skipStack.at(-1) === name) skipStack.pop();
        continue;
      }
      if (name === 'a' && linkHref !== undefined) {
        const label = linkText.join('').trim();
        const href = linkHref;
        linkHref = undefined;
        linkText = [];
        push(label && href && !href.startsWith('#') ? `[${label}](${href})` : label);
      } else if (name === 'code' && !inPre && inCode) { inCode = false; push('`'); }
      else if (name === 'pre' && inPre) { inPre = false; out.push('\n```\n\n'); }
      else if (name === 'blockquote') { inBlockquote = false; out.push('\n\n'); }
      else if (name === 'tr' && tableRow.length) { tableRows.push(tableRow); tableRow = []; }
      else if (name === 'table') flushTable();
      else if (HEADING.test(name) || name === 'p' || name === 'div' || name === 'section' || name === 'article') out.push('\n\n');
      else if (name === 'li') out.push('\n');
      continue;
    }

    const name = /^[a-z][a-z0-9:-]*/i.exec(inside)?.[0].toLowerCase();
    if (!name) continue;
    const trimmed = inside.trimEnd();
    const selfClosing = trimmed.endsWith('/') || VOID.has(name);
    const attrs = trimmed.slice(name.length, trimmed.endsWith('/') ? -1 : undefined);

    if (name === 'script' || name === 'style') {
      if (!selfClosing) {
        const close = new RegExp(`</${name}\\b[^>]*>`, 'gi');
        close.lastIndex = i;
        const m = close.exec(html);
        i = m ? m.index + m[0].length : html.length;
      }
      continue;
    }
    if (skipStack.length) {
      if (!selfClosing && SKIP.has(name)) skipStack.push(name);
      continue;
    }
    if (!selfClosing && (SKIP.has(name) || isHidden(attrs))) { skipStack.push(name); continue; }

    const h = HEADING.exec(name);
    if (h) out.push(`\n\n${'#'.repeat(Number(h[1]))} `);
    else if (name === 'p') out.push(inBlockquote ? '\n> ' : '\n\n');
    else if (name === 'br') push('\n');
    else if (name === 'hr') out.push('\n\n---\n\n');
    else if (name === 'li') out.push('\n- ');
    else if (name === 'blockquote') { inBlockquote = true; out.push('\n\n> '); }
    else if (name === 'pre') { inPre = true; out.push('\n\n```\n'); }
    else if (name === 'code' && !inPre) { inCode = true; push('`'); }
    else if (name === 'a' && !selfClosing) { linkHref = attr(attrs, 'href') ?? ''; linkText = []; }
    else if (name === 'th' || name === 'td') tableRow.push('');
  }
  flushTable();

  return out
    .join('')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
