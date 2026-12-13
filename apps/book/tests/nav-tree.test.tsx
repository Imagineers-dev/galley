// The sidebar's tree: the names its folders show and the page a folder may have, what is kept open, which entry is
// where you are, and the tree as it is drawn, every section holding its folders and every folder its pages.
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Sidebar } from '../app/ui/shell/sidebar';
import { documentsIn } from '../lib/book/assets';
import { folderTrail, namedFolders } from '../lib/book/folders';
import { folderKey, isHere, keptValue, openEntries, sectionKey } from '../lib/book/nav-open';
import type { BookRecord } from '../lib/book/types';
import { current } from '../lib/book/views';

vi.mock('next/navigation', () => ({
  usePathname: () => '/b/asset/scene-1', useSearchParams: () => new URLSearchParams(), useRouter: () => ({ refresh: () => undefined }),
}));

let minute = 0;
const rec = (id: string, kind: BookRecord['kind'], body: object): BookRecord =>
  ({ book: 'b', id, kind, by: 'agent:claude', replaces: null, at: new Date(Date.UTC(2026, 0, 1, 0, minute++)).toISOString(), body: body as Record<string, unknown> });
const doc = (slug: string, folder: string, section = 'story', title = slug) =>
  rec(`asset:${slug}`, 'asset', { title, slug, section, folder, written: true, file: { name: 'a.md', type: 'text/markdown', size: 1, hash: 'h' } });
const book = (...docs: BookRecord[]) => current([
  rec('project', 'project', { title: 'P', forWriter: 'x' }), rec('section:story', 'section', { title: 'Story', slug: 'story' }), ...docs,
]);
const foldersOf = (...docs: BookRecord[]) => namedFolders(documentsIn(book(...docs), docs[0].body.section as string));
const labels = (...paths: string[]) => foldersOf(...paths.map((p, i) => doc(`d${i}`, p))).map((f) => f.label);

describe('what a folder is called', () => {
  it('reads in words, and leaves out numbers that only put every folder in order', () => {
    expect(labels('market-size', 'users')).toEqual(['Market size', 'Users']);
    expect(labels('2-versions', '10-notes', '1-ideas')).toEqual(['Ideas', 'Versions', 'Notes']);
  });

  it('keeps a number that means something', () => {
    expect(labels('90-day-plan')).toEqual(['90 day plan']);
    expect(labels('3-d-models', 'users')).toEqual(['3 d models', 'Users']);
    expect(labels('1-rivals', '2-rivals')).toEqual(['1 rivals', '2 rivals']);
    expect(labels('2026', '2025')).toEqual(['2025', '2026']);
    expect(labels('11-03', '12-07')).toEqual(['11 03', '12 07']);
    expect(labels('1-30-days', '31-60-days')).toEqual(['1 30 days', '31 60 days']);
  });

  it('is its page\'s title when a document in it carries its name, with the number first', () => {
    const [f] = foldersOf(doc('versions', '2-versions', 'story', 'Every version'), doc('v1', '2-versions'));
    expect([f.label, f.page?.id]).toEqual(['Every version', 'asset:versions']);
    expect(foldersOf(doc('x', '1-x'), doc('1-x', '1-x'))[0].page?.id).toBe('asset:1-x');
    expect(foldersOf(doc('versions', ''), doc('v1', 'versions'))[0].page).toBeUndefined();
  });

  it('leaves the editor\'s problem spaces as they were typed', () => {
    const [a, b] = foldersOf(doc('billing', '1-billing', 'prompts'), doc('p', '2-sign-in', 'prompts'));
    expect([a.label, a.page, b.label]).toEqual(['1-billing', undefined, '2-sign-in']);
  });

  it('names the way down to a folder', () => {
    const folders = foldersOf(doc('a', '2-versions/v1-first'), doc('b', '1-ideas'));
    expect(folderTrail(folders, '2-versions/v1-first').map((f) => f.label)).toEqual(['Versions', 'V1 first']);
    expect(folderTrail(folders, '')).toEqual([]);
    expect(folderTrail(folders, '2-versions-old')).toEqual([]);
  });
});

describe('what the sidebar keeps open', () => {
  const left = (open: string[], closed: string[] = []) => keptValue([...open.map((key) => ({ key, open: true })), ...closed.map((key) => ({ key, open: false }))]);

  it('is the first chapter at first, then exactly what the reader left open, at any depth', () => {
    expect([...openEntries(undefined, 'feature:a')]).toEqual(['feature:a']);
    expect([...openEntries('', 'feature:a')]).toEqual([]);
    const deep = ['feature:a', 'feature:a-b', 'feature:a-b-c', folderKey('research', 'market/rivals/eu')];
    expect([...openEntries(left(deep, ['feature:z']), 'feature:a')]).toEqual(deep);
    expect([...openEntries('%E0%A4%A|feature:x', undefined)]).toEqual(['feature:x']);
  });

  it('is every section until one is closed, even for a reader whose cookie is older than that', () => {
    const [story, research] = [sectionKey('story'), sectionKey('research')];
    expect([...openEntries('feature:a', undefined, [story, research])]).toEqual([story, research, 'feature:a']);
    expect([...openEntries(left([research, 'feature:a'], [story]), undefined, [story, research])]).toEqual([research, 'feature:a']);
  });

  it('never outgrows a cookie, and keeps the closed sections first', () => {
    const value = left(Array.from({ length: 300 }, (_, i) => folderKey('research', `a-long-folder-name-${i}`)), [sectionKey('story')]);
    expect(value.length).toBeLessThanOrEqual(3500);
    expect(openEntries(value, undefined, [sectionKey('story')]).has(sectionKey('story'))).toBe(false);
    expect(openEntries(value, undefined).size).toBeGreaterThan(40);
  });
});

describe('where you are', () => {
  it('is the same page and, in a section, the same folder, whatever the tag', () => {
    expect(isHere('/b/asset/x', '/b/asset/x', '')).toBe(true);
    expect(isHere('/b/s/story?folder=a%2Fb', '/b/s/story', 'folder=a/b&tag=t')).toBe(true);
    expect(isHere('/b/s/story', '/b/s/story', 'folder=a')).toBe(false);
    expect(isHere('/b/s/story?folder=a', '/b/s/story', '')).toBe(false);
  });
});

describe('the tree as it is drawn', () => {
  const now = book(doc('scene-1', '1-promise', 'story', 'Scene one'), doc('1-promise', '1-promise', 'story', 'The promise'), doc('old', '2-more/deep', 'story', 'Old page'), doc('loose', '', 'story', 'Loose page'));
  const html = renderToStaticMarkup(<Sidebar book="b" now={now} books={[]} waiting={0} disagreements={0} open={new Set([sectionKey('story')])} toDo={0} />);
  const inside = (key: string) => {
    const from = html.indexOf(`data-node="${key}"`);
    let depth = 1;
    for (const m of html.slice(from).matchAll(/<(\/?)details/g)) if ((depth += m[1] ? -1 : 1) === 0) return html.slice(from, from + m.index);
    return '';
  };

  it('holds every folder in its section and every page in its folder', () => {
    expect(inside('section:story')).toContain('Loose page');
    expect(inside(folderKey('story', '1-promise'))).toContain('Scene one');
    expect(inside(folderKey('story', '2-more'))).toContain(`data-node="${folderKey('story', '2-more/deep')}"`);
    expect(inside(folderKey('story', '2-more/deep'))).toContain('Old page');
    expect(inside(folderKey('story', '1-promise'))).not.toContain('Loose page');
  });

  it('shows a folder\'s page once, as the folder\'s own row', () => {
    expect(html.split('>The promise<').length - 1).toBe(1);
  });

  it('opens what was left open, lets several stay open, and marks one current page', () => {
    expect(html).toMatch(/data-node="section:story" open=""/);
    expect(html).not.toMatch(/data-node="folder:[^"]*" open=""/);
    expect(html).not.toContain('<details name');
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
  });

  it('leaves a section with nothing in it as a plain heading', () => {
    expect(html).toContain('Research');
    expect(html).not.toContain('data-node="section:research"');
  });
});
