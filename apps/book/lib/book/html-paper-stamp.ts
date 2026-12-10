// Stamping an HTML paper for its sandboxed frame: exact id="pN" data-p="¶N" attributes on the tags scanHtmlPaper()
// numbered (stripping only pre-existing id / data-p / data-gap attributes with a quote-aware attribute scanner), the
// house style for writing at the top of the paper's head (before its own styles, and at no weight, so they win), its
// plain code blocks coloured, plus the Day/Night scheme, ¶ badge styling, height reporter and #pN scroll bridge before
// the real </body> or </html>. Every change is made in one pass, at the positions one scan found. Pure.
import type { Theme } from '../theme';
import { colouredBlock } from './highlight';
import { scanHtmlPaper } from './html-paper';
import { WRITING_FRAME_CSS } from './writing-frame.generated';

const RESERVED_ATTRS = new Set(['id', 'data-p', 'data-gap']);

/** Rewrites an opening <p ...> or <li ...> tag, dropping only exact id, data-p and data-gap attributes. */
function rewriteOpeningTag(openTag: string, added: string): string {
  const inner = openTag.slice(1, -1);
  const tagName = /^[a-z][a-z0-9:-]*/i.exec(inner)?.[0] ?? 'p';
  const kept: string[] = [];
  let i = tagName.length;
  while (i < inner.length) {
    while (i < inner.length && /\s/.test(inner[i])) i++;
    if (i >= inner.length || inner[i] === '/') break;
    const nameStart = i;
    while (i < inner.length && !/[\s=/]/.test(inner[i])) i++;
    const attrName = inner.slice(nameStart, i).toLowerCase();
    let wsEnd = i;
    while (wsEnd < inner.length && /\s/.test(inner[wsEnd])) wsEnd++;
    if (inner[wsEnd] === '=') {
      i = wsEnd + 1;
      while (i < inner.length && /\s/.test(inner[i])) i++;
      if (inner[i] === '"' || inner[i] === "'") {
        const q = inner[i++];
        while (i < inner.length && inner[i] !== q) i++;
        if (i < inner.length) i++;
      } else {
        while (i < inner.length && !/\s/.test(inner[i])) i++;
      }
    }
    if (!RESERVED_ATTRS.has(attrName)) kept.push(inner.slice(nameStart, i));
  }
  return `<${[tagName, ...kept, added].join(' ')}>`;
}

const BRIDGE_JS = `(() => {
  const root = document.documentElement;
  let last = 0, streak = 0, streakAt = 0;
  const send = (msg) => parent !== window && parent.postMessage(msg, '*');
  const measure = () => {
    const body = document.body;
    if (!body) return;
    const top = root.getBoundingClientRect().top;
    const pad = parseFloat(getComputedStyle(body).marginBottom) || 0;
    const h = Math.max(120, Math.min(24000, Math.ceil(body.getBoundingClientRect().bottom - top + pad)));
    const delta = h - last;
    if (Math.abs(delta) <= 1) return;
    const now = performance.now();
    streak = delta > 0 && delta <= 64 && now - streakAt < 600 ? streak + 1 : 0;
    streakAt = now;
    if (streak > 8) return;
    last = h;
    send({ type: 'galley:height', height: h });
  };
  const goto = (id) => {
    for (const old of document.querySelectorAll('[data-target]')) old.removeAttribute('data-target');
    const el = id ? document.getElementById(id) : null;
    if (!el) return;
    for (let d = el.parentElement; d; d = d.parentElement) if (d.tagName === 'DETAILS') d.open = true;
    el.setAttribute('data-target', 'true');
    measure();
    if (parent === window || root.scrollHeight > innerHeight + 4) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    send({ type: 'galley:anchor-y', y: Math.round(el.getBoundingClientRect().top) });
  };
  addEventListener('message', (e) => {
    if (e.source !== parent || !e.data) return;
    if (e.data.type === 'galley:theme') root.style.colorScheme = e.data.theme === 'light' || e.data.theme === 'dark' ? e.data.theme : 'light dark';
    if (e.data.type === 'galley:goto') goto(String(e.data.id || ''));
  });
  document.addEventListener('click', (e) => {
    const a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    const href = (a.getAttribute('href') || '').trim();
    if (href.startsWith('#')) { e.preventDefault(); goto(href.slice(1)); return; }
    if (!/[\\u0000-\\u001f\\u007f\\\\]/.test(href) && /^(?:https?:\\/\\/|\\/(?![/\\\\]))/i.test(href)) {
      a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener noreferrer'); return;
    }
    e.preventDefault();
  }, true);
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(measure);
    ro.observe(root);
    if (document.body) ro.observe(document.body);
  }
  addEventListener('load', () => { measure(); send({ type: 'galley:ready' }); });
  measure();
  send({ type: 'galley:ready' });
})();`;

/** The scheme the reader chose (or the system's), and --night with it, which thins reading text a little at night. */
const schemeCss = (theme?: Theme) => (theme
  ? `:root { color-scheme: ${theme}; } :where(:root) { --night: ${theme === 'dark' ? 1 : 0}; }`
  : ':where(:root) { color-scheme: light dark; } @media (prefers-color-scheme: dark) { :where(:root) { --night: 1; } }');

type Edit = { start: number; end: number; text: string };

export function stampHtmlPaper(html: string, options: { gaps?: Set<number>; theme?: Theme } = {}): string {
  const { hits, code, headStart, bodyEnd, htmlEnd } = scanHtmlPaper(html);
  const gaps = options.gaps ?? new Set<number>();
  const bridge = `<style data-galley>${schemeCss(options.theme)}
:where(html, body) { height: auto; min-height: 0; }
:where(body) { display: flow-root; }
:where([data-p])::after { content: " " attr(data-p); font: 500 11px/1.4 system-ui, sans-serif; letter-spacing: .06em; opacity: .48; white-space: nowrap; }
:where([data-gap="true"]) { background: light-dark(#F2F4F8, #181B21); box-shadow: -6px 0 0 light-dark(#F2F4F8, #181B21), 6px 0 0 light-dark(#F2F4F8, #181B21); border-radius: 3px; }
:where([data-target="true"]) { background: light-dark(#ECEFF4, #20242C); box-shadow: -6px 0 0 light-dark(#ECEFF4, #20242C), 6px 0 0 light-dark(#ECEFF4, #20242C); border-radius: 3px; }
</style><script data-galley>${BRIDGE_JS}</script>`;
  const insertAt = bodyEnd ?? htmlEnd ?? html.length;
  const edits: Edit[] = [
    // The house style may land before the paper's <meta charset>; the frame's response names utf-8 in its headers.
    { start: headStart, end: headStart, text: `<style data-galley-writing>${WRITING_FRAME_CSS}</style>` },
    ...code.filter((c) => c.end <= insertAt).map((c) => ({ start: c.start, end: c.end, text: colouredBlock(html, c) })),
    ...hits.filter((h) => h.openEnd <= insertAt).map((h) => ({
      start: h.openStart, end: h.openEnd,
      text: rewriteOpeningTag(html.slice(h.openStart, h.openEnd), `id="p${h.n}" data-p="¶${h.n}"${gaps.has(h.n) ? ' data-gap="true"' : ''}`),
    })),
    { start: insertAt, end: insertAt, text: bridge },
  ];
  // From the end back, so each edit's positions still hold; edits at one position keep the order of the list.
  let out = html;
  for (const e of edits.map((e, k) => ({ ...e, k })).sort((a, b) => b.start - a.start || b.k - a.k)) out = `${out.slice(0, e.start)}${e.text}${out.slice(e.end)}`;
  return out;
}
