// Code in anything agents write, coloured on the server so it reads the same in Markdown, in documents and in the
// sealed paper frame, with no script in the reader's browser. Every token is escaped by highlight.js; a language it
// does not know is shown escaped and plain, and the language is always named (never guessed). The colours are the
// --code-* tokens, set by the house style for writing (app/styles/writing.css). Pure.
import hljs from 'highlight.js/lib/core';
import bash from 'highlight.js/lib/languages/bash';
import css from 'highlight.js/lib/languages/css';
import diff from 'highlight.js/lib/languages/diff';
import go from 'highlight.js/lib/languages/go';
import java from 'highlight.js/lib/languages/java';
import javascript from 'highlight.js/lib/languages/javascript';
import json from 'highlight.js/lib/languages/json';
import kotlin from 'highlight.js/lib/languages/kotlin';
import markdown from 'highlight.js/lib/languages/markdown';
import python from 'highlight.js/lib/languages/python';
import rust from 'highlight.js/lib/languages/rust';
import sql from 'highlight.js/lib/languages/sql';
import swift from 'highlight.js/lib/languages/swift';
import typescript from 'highlight.js/lib/languages/typescript';
import xml from 'highlight.js/lib/languages/xml';
import yaml from 'highlight.js/lib/languages/yaml';
import { type CodeBlock, decodeEntities, scanHtmlPaper } from './html-paper';

const LANGUAGES = { bash, css, diff, go, java, javascript, json, kotlin, markdown, python, rust, sql, swift, typescript, xml, yaml };
for (const [name, language] of Object.entries(LANGUAGES)) hljs.registerLanguage(name, language);
hljs.registerAliases(['tsx', 'mts', 'cts'], { languageName: 'typescript' });
hljs.registerAliases(['jsx', 'mjs', 'cjs'], { languageName: 'javascript' });
hljs.registerAliases(['shell', 'zsh', 'console'], { languageName: 'bash' });

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeCode = (code: string) => code.replace(/[&<>"']/g, (c) => ESCAPES[c]);

/** A code block's inside as HTML: coloured when the language is known, else escaped and plain. */
export function highlight(code: string, lang = ''): string {
  const name = lang.trim().toLowerCase();
  return name && hljs.getLanguage(name) ? hljs.highlight(code, { language: name, ignoreIllegals: true }).value : escapeCode(code);
}

/** One code block an HTML scan found (only text inside), coloured: the HTML that replaces its inside. */
export const colouredBlock = (html: string, block: CodeBlock): string => highlight(decodeEntities(html.slice(block.start, block.end)), block.lang);

/** HTML with every `<pre><code class="language-x">` that holds only text coloured; nothing else changes. */
export function highlightBlocks(html: string): string {
  let out = html;
  for (const block of [...scanHtmlPaper(html).code].reverse()) out = `${out.slice(0, block.start)}${colouredBlock(html, block)}${out.slice(block.end)}`;
  return out;
}
