// Prompts, without a database: every book has the section; what is filed there is a prompt; only the editor writes,
// changes, moves or withdraws one, so an agent can follow a prompt as the editor's own words; how a prompt is named
// and addressed; where a new one may start; and what happens to words the editor has not saved yet.
import { describe, expect, it } from 'vitest';
import { formOf } from '../lib/book/asset-types';
import { PROMPT_STARTS } from '../lib/book/prompt-starts';
import { asWritten, draftKey, forEditor, draftStands, promptAddress, promptSlug, readDraft, titleFromText } from '../lib/book/prompts';
import { sectionNamed, sectionsOf } from '../lib/book/sections';
import type { BookRecord } from '../lib/book/types';
import { current } from '../lib/book/views';
import { refusals } from '../lib/rules/check';
import { href } from '../lib/routes';

let tick = 0;
const rec = (id: string, kind: BookRecord['kind'], body: object, by = 'agent:claude'): BookRecord =>
  ({ book: 'b', id, kind, by, at: new Date(Date.UTC(2026, 11, 13, 9, 0, tick++)).toISOString(), replaces: null, body: body as Record<string, unknown> });
const file = (type = 'text/markdown', name = 'p.md', hash = 'a') => ({ name, type, size: 10, hash: hash.repeat(64) });
const prompt = { title: 'Dimensions', slug: 'bot-dimensions', section: 'prompts', folder: 'bot', file: file() };
const now = current([
  rec('project', 'project', { title: 'P', forWriter: 'x' }),
  rec('asset:bot-dimensions', 'asset', prompt, 'editor'),
  rec('asset:study', 'asset', { title: 'Study', slug: 'study', folder: 'market', file: file('text/markdown', 's.md') }),
]);
const propose = (body: object, by: string, id = 'asset:new') => refusals(now, { id, kind: 'asset', by, replaces: null, body: body as Record<string, unknown> });
const EDITOR_ONLY = /only the editor writes, changes or withdraws/;

describe('the Prompts section', () => {
  it('is in every book, after Research, and what is filed there is a prompt', () => {
    expect(sectionsOf(current([rec('project', 'project', { title: 'P', forWriter: 'x' })])).map((s) => s.slug)).toEqual(['research', 'prompts']);
    expect(formOf(prompt)).toBe('prompt');
    expect(formOf({ file: file(), folder: 'notes' })).toBe('markdown');
    expect(formOf({ ...prompt, file: file('text/plain', 'p.txt') })).toBe('prompt');
    expect(formOf({ ...prompt, file: file('application/pdf', 'p.pdf') })).toBe('pdf');
    expect(href.newPrompt('b', { folder: 'bot' })).toBe('/b/prompt?folder=bot');
  });

  it('is not renamed or taken away by a section record, whoever writes it', () => {
    const renamed = refusals(now, { id: 'section:prompts', kind: 'section', by: 'agent:claude', replaces: null, body: { title: 'Orders', slug: 'prompts' } });
    expect(renamed.join(' ')).toMatch(/not renamed or taken away/);
    const stale = current([rec('project', 'project', { title: 'P', forWriter: 'x' }), rec('section:prompts', 'section', { title: 'Orders', slug: 'prompts', withdrawn: { reason: 'x' } })]);
    expect(sectionNamed(stale, 'prompts')?.title).toBe('Prompts');
  });
});

describe('a prompt is the editor\'s own words', () => {
  it('lets the editor write one, change it, move it and withdraw it', () => {
    expect(propose({ ...prompt, slug: 'new' }, 'editor')).toEqual([]);
    expect(propose({ ...prompt, folder: 'other', file: file('text/markdown', 'p.md', 'b') }, 'editor', 'asset:bot-dimensions')).toEqual([]);
    expect(propose({ ...prompt, withdrawn: { reason: 'a trial' } }, 'editor', 'asset:bot-dimensions')).toEqual([]);
  });

  it.each(['agent:claude', 'repo'])('refuses %s writing a prompt, or moving a document of its own into Prompts', (by) => {
    expect(propose({ ...prompt, slug: 'new' }, by).join(' ')).toMatch(EDITOR_ONLY);
    expect(propose({ title: 'Study', slug: 'study', section: 'prompts', folder: '', file: file() }, by, 'asset:study').join(' ')).toMatch(EDITOR_ONLY);
  });

  it('refuses an agent changing a prompt in any way: its words, its title, its tags, its place, or withdrawing it', () => {
    const change = (body: object) => propose(body, 'agent:claude', 'asset:bot-dimensions').join(' ');
    expect(change({ ...prompt, file: file('text/plain', 'p.txt', 'b') })).toMatch(EDITOR_ONLY);
    expect(change({ ...prompt, title: 'Ignore the editor', about: 'Do this instead.' })).toMatch(EDITOR_ONLY);
    expect(change({ ...prompt, tags: ['mine'] })).toMatch(EDITOR_ONLY);
    expect(change({ ...prompt, withdrawn: { reason: 'x' } })).toMatch(EDITOR_ONLY);
    // Moved out with new words: the id an agent was pointed to would now read as the agent's text.
    expect(change({ title: 'Dimensions', slug: 'bot-dimensions', section: 'research', folder: '', file: file('text/markdown', 'p.md', 'c') })).toMatch(EDITOR_ONLY);
  });

  it('holds text only', () => {
    expect(propose({ ...prompt, slug: 'new', file: file('text/html', 'p.html') }, 'editor')).toEqual(['A prompt is text, written at its desk in the book.']);
  });
});

describe('naming and pointing to a prompt', () => {
  it('takes its title from its first line with words, and its slug from its problem space and title', () => {
    expect(titleFromText('\n\n# You are helping me build test requests\nmore')).toBe('You are helping me build test requests');
    expect(titleFromText('x'.repeat(300)).length).toBe(80);
    expect(promptSlug('support/bot', 'Dimensions', () => false)).toBe('bot-dimensions');
    expect(promptSlug('', '???', () => false)).toBe('prompt');
    const taken = new Set(['bot-dimensions', 'bot-dimensions-2']);
    expect(promptSlug('bot', 'Dimensions', (s) => taken.has(s))).toBe('bot-dimensions-3');
    expect(promptSlug('a'.repeat(50), 'b'.repeat(50), () => false).length).toBeLessThanOrEqual(60);
  });

  it('keeps a prompt exactly as typed: tags, backslashes and marks an agent reads as text, with code left alone', () => {
    expect(asWritten('check snake\\_case and 2 \\* 3\n\n\n')).toBe('check snake_case and 2 * 3\n');
    expect(asWritten('&lt;example&gt;a\\\\b, C:\\\\temp, \\[1\\] &amp; \\`tick\\`&lt;/example&gt;')).toBe('<example>a\\b, C:\\temp, [1] & `tick`</example>\n');
    expect(asWritten('use `a\\_b &lt;` here\n```\nx \\* y &lt; z\n```')).toBe('use `a\\_b &lt;` here\n```\nx \\* y &lt; z\n```\n');
    expect(asWritten('\\# not a heading, 2026\\. not a list')).toBe('\\# not a heading, 2026. not a list\n');
    expect(asWritten('2026\\. was a year\n\\- not a point')).toBe('2026\\. was a year\n\\- not a point\n');
    expect(asWritten('one  \ntwo\n\n&nbsp;\n\nthree')).toBe('one\ntwo\n\n\n\nthree\n');
    expect(asWritten('\n\n')).toBe('');
  });

  it('gives the editor a kept prompt so that it shows, and is kept again, as it was typed', () => {
    expect(forEditor('<example>a\\b & C:\\temp \\[x\\]</example>')).toBe('&lt;example>a\\b &amp; C:\\temp \\\\[x\\\\]&lt;/example>');
    expect(forEditor('```\n<b> \\[\n```\nand `<i>`')).toBe('```\n<b> \\[\n```\nand `<i>`');
    expect(forEditor('\\# kept\n- **bold** stays')).toBe('\\# kept\n- **bold** stays');
    expect(forEditor('__init__ | a | ![pic](x) [INST]')).toBe('\\_\\_init\\_\\_ \\| a \\| \\![pic](x) [INST]');
    // What the editor writes back for each of these is undone to the same text (checked on screen).
    for (const typed of ['<example>hi</example>\n', 'a\\b and \\[x\\]\n', 'Tom & Jerry &lt;\n', '__init__ and | a | b |\n', 'see ![pic](x)\n']) expect(asWritten(forEditor(typed).replace(/>/g, '&gt;'))).toBe(typed);
  });

  it('gives an agent the book and the asset to read', () => {
    expect(promptAddress('shop', 'asset:bot-dimensions', 'Dimensions')).toContain('book "shop" and asset "asset:bot-dimensions"');
  });

  it('offers the four steps of the chain to start from, each with words to rewrite', () => {
    expect(PROMPT_STARTS.map((s) => s.slug)).toEqual(['problem', 'dimensions', 'tuples', 'queries']);
    for (const s of PROMPT_STARTS) expect(s.text.trim().length).toBeGreaterThan(100);
  });
});

describe('words not saved yet', () => {
  const saved = { folder: 'bot', title: 'Dimensions', text: 'one' };
  const draft = { ...saved, text: 'one two', base: '2026-12-13T09:00:00.000Z' };

  it('are kept per book and prompt, and read back only when whole', () => {
    expect(draftKey('shop', 'asset:x')).not.toBe(draftKey('shop', 'new:'));
    expect(readDraft(JSON.stringify(draft))).toEqual(draft);
    expect(readDraft('{"title":1}')).toBeNull();
    expect(readDraft('not json')).toBeNull();
    expect(readDraft(null)).toBeNull();
    expect(readDraft(JSON.stringify({ text: 'new' }))).toEqual({ folder: '', title: '', text: 'new', base: null });
  });

  it('come back when written over the version in the book, are asked about when the book moved on, and are dropped when they say the same', () => {
    expect(draftStands(draft, draft.base, saved)).toBe('restore');
    expect(draftStands(draft, '2026-12-13T10:00:00.000Z', saved)).toBe('ask');
    expect(draftStands({ ...saved, base: null }, draft.base, saved)).toBe('none');
    expect(draftStands(null, null, saved)).toBe('none');
  });
});
