// Code agents write is coloured on the server, the same way in Markdown, in documents and in the sealed paper frame,
// and nothing it holds can become markup. The frame carries the house style at the top of its head, never before a
// doctype and always before the paper's own styles, and its ¶ numbers stay exactly as they were.
import { describe, expect, it } from 'vitest';
import { highlight, highlightBlocks } from '../lib/book/highlight';
import { readableHtml } from '../lib/book/html';
import { htmlParagraphs, scanHtmlPaper } from '../lib/book/html-paper';
import { stampHtmlPaper } from '../lib/book/html-paper-stamp';
import { renderMarkdown } from '../lib/book/markdown';
import { TEMPLATES } from '../lib/mcp/templates';

const HOUSE = '<style data-galley-writing>';

describe('colouring code', () => {
  it('colours a named language and escapes everything else', () => {
    expect(highlight('const a = 1;', 'ts')).toContain('<span class="hljs-keyword">const</span>');
    expect(highlight('</code><script>x()</script>', 'nonsense')).toBe('&lt;/code&gt;&lt;script&gt;x()&lt;/script&gt;');
    expect(highlight('"</pre><img src=x onerror=y>"', 'js')).not.toMatch(/<(img|\/pre)/);
  });

  it('colours a Markdown fence that names its language, and leaves a plain one plain', () => {
    const html = renderMarkdown('```ts\nlet a = "<b>";\n```\n\n```\n<b>plain</b>\n```');
    expect(html).toContain('<code class="language-ts"><span class="hljs-keyword">let</span>');
    expect(html).toContain('&lt;b&gt;plain&lt;/b&gt;');
    expect(html).not.toContain('<b>');
  });

  it('wraps a Markdown table so a wide one scrolls', () => {
    expect(renderMarkdown('| a |\n|---|\n| 1 |')).toMatch(/^<div class="table"><table>[\s\S]*<\/table><\/div>/);
  });

  it('leaves code that holds markup, sits in a script or names no language exactly as written', () => {
    const html = '<pre><code class="language-js">a<b>c</b></code></pre><script>"<pre><code class=\\"language-js\\">x</code></pre>"</script><pre><code>let</code></pre>'
      + '<pre><code class="language-js">a &ne; b</code></pre><pre><code class="language-js">a</span> b</code></pre>';
    expect(highlightBlocks(html)).toBe(html);
  });
});

describe('a written document', () => {
  const html = readableHtml('<div class="note evil" onclick="x()"><p class="lede">Hi</p></div><span class="hljs-keyword">fake</span>'
    + '<pre><code class="language-ts hostile">const a = 1 &lt; 2;</code></pre><table id="t"><tr><td>1</td></tr></table>');

  it('keeps the house classes and drops every other', () => {
    expect(html).toContain('<div class="note"><p class="lede">Hi</p></div>');
    expect(html).toContain('<span>fake</span>');
    for (const bad of ['evil', 'onclick', 'hostile']) expect(html).not.toContain(bad);
  });

  it('colours its code after it is made safe, and wraps its tables', () => {
    expect(html).toContain('<code class="language-ts"><span class="hljs-keyword">const</span> a = <span class="hljs-number">1</span> &lt; <span class="hljs-number">2</span>;</code>');
    expect(html).toContain('<div class="table"><table id="t">');
  });
});

describe('the house style in a sealed paper', () => {
  it('goes after <head>, else <html>, else the doctype, else first', () => {
    const at = (html: string) => stampHtmlPaper(html).indexOf(HOUSE);
    expect(at('<!doctype html><html lang="en"><head><style>p{}</style></head><body><p>A</p></body></html>')).toBe('<!doctype html><html lang="en"><head>'.length);
    expect(at('<!DOCTYPE html><html><body><p>A</p></body></html>')).toBe('<!DOCTYPE html><html>'.length);
    expect(at('<!doctype html><meta charset="utf-8"><p>A</p>')).toBe('<!doctype html>'.length);
    expect(at('<p>A</p>')).toBe(0);
    expect(at('<!-- <head> --><p>A</p>')).toBe(0);
  });

  it('comes before the paper\'s own style, so the paper\'s rules win', () => {
    const out = stampHtmlPaper('<!doctype html><head><style>table{border:0}</style></head><p>A</p>');
    expect(out.indexOf(HOUSE)).toBeLessThan(out.indexOf('<style>table'));
  });

  it('colours a plain code block in place, even inside a numbered line', () => {
    const out = stampHtmlPaper('<ul><li>Run <pre><code class="language-bash">echo "hi"</code></pre></li></ul>');
    expect(out).toContain('<li id="p1" data-p="¶1">Run <pre><code class="language-bash"><span class="hljs-built_in">echo</span>');
  });

  it('sets night when the reader chose it, and follows the system otherwise', () => {
    expect(stampHtmlPaper('<p>A</p>', { theme: 'dark' })).toContain(':where(:root) { --night: 1; }');
    expect(stampHtmlPaper('<p>A</p>')).toContain('@media (prefers-color-scheme: dark) { :where(:root) { --night: 1; } }');
  });

  it('keeps every template\'s ¶ lines exactly, and finds its code', () => {
    for (const [kind, t] of Object.entries(TEMPLATES)) {
      expect(htmlParagraphs(stampHtmlPaper(t.html)), kind).toEqual(htmlParagraphs(t.html));
    }
    expect(scanHtmlPaper(TEMPLATES.plan.html).code.map((c) => c.lang)).toEqual(['ts']);
  });
});
