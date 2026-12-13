// What the sidebar's tree remembers and marks. Any entry with entries under it (a section, a chapter, a feature or a
// folder at any depth) opens and closes by itself. What the reader opened is kept in a cookie per book, so the next
// page is drawn the same way. A section is open until it is closed, so a closed one is kept as "!" and its key. Pure.

/** The cookie that keeps a book's entries as they were left; "" when nothing was opened or closed. */
export const navCookie = (book: string) => `galley_open_${book}`;

/** The sidebar key of a section's folder; a feature's key is its id. */
export const folderKey = (section: string, path: string) => `folder:${section}/${path}`;

/** The sidebar key of a section; "product" is the book's own features. */
export const sectionKey = (slug: string) => `section:${slug}`;
const isSection = (key: string) => key.startsWith('section:');

/** The open entries: the ones kept (at first, only the first chapter), and every section that was not closed. */
export function openEntries(kept: string | undefined, first: string | undefined, sections: string[] = []): Set<string> {
  const keys = kept === undefined ? (first ? [first] : []) : kept.split('|').map((k) => { try { return decodeURIComponent(k); } catch { return ''; } }).filter(Boolean);
  const closed = new Set(keys.filter((k) => k.startsWith('!')).map((k) => k.slice(1)));
  return new Set([...sections.filter((s) => !closed.has(s)), ...keys.filter((k) => !k.startsWith('!'))]);
}

/** A browser drops a cookie over 4 KB without a word, so the value stops short of that. */
const ROOM = 3500;

/** The cookie's value for the tree as it stands: the sections closed, then the other entries open, as many as fit. */
export function keptValue(entries: Iterable<{ key: string; open: boolean }>): string {
  const all = [...entries];
  const keys = [...all.filter((e) => isSection(e.key) && !e.open).map((e) => `!${e.key}`), ...all.filter((e) => !isSection(e.key) && e.open).map((e) => e.key)];
  let value = '';
  for (const key of keys.map(encodeURIComponent)) {
    if (value.length + key.length + 1 > ROOM) break;
    value += value ? `|${key}` : key;
  }
  return value;
}

const folderOf = (query: string | undefined) => new URLSearchParams(query).get('folder') ?? '';

/** Whether an address is the page you are on: the same path and, in a section, the same folder (a tag changes neither). */
export function isHere(to: string, path: string, query: string): boolean {
  const [page, asked] = to.split('?');
  return page === path && folderOf(asked) === folderOf(query);
}
