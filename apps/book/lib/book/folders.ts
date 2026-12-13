// A section's folders as a reader sees them: each under a name in words, and under its own page when a document in it
// carries the folder's name. The paths, and what agents are told (folderTree), stay as they were typed. Pure.
import { type Asset, PROMPTS, sectionOf } from './asset-types';
import { type Folder, folderTree } from './assets';
import type { Entry } from './views';

export type NamedFolder = { path: string; label: string; count: number; page?: Entry<Asset>; children: NamedFolder[] };

/** The number that only puts a folder in its place: "2-" in "2-versions", never the month in "11-03". */
const ORDER = /^\d{1,2}-(?=[a-z])/;
const unnumbered = (name: string) => name.replace(ORDER, '');
const inWords = (name: string) => name.charAt(0).toUpperCase() + name.slice(1).replace(/-+/g, ' ');

/** Numbers are left out only when they do nothing but order: every folder side by side has one, and no two names meet. */
function onlyOrders(side: Folder[]): boolean {
  return side.length > 1 && side.every((f) => ORDER.test(f.name)) && new Set(side.map((f) => unnumbered(f.name))).size === side.length;
}

/** The document that is a folder's own page: filed in it, under the folder's name (with its number, else without). */
function pageOf(docs: Entry<Asset>[], f: Folder): Entry<Asset> | undefined {
  const inside = docs.filter((d) => d.body.folder === f.path);
  return inside.find((d) => d.body.slug === f.name) ?? inside.find((d) => d.body.slug === unnumbered(f.name));
}

/** The folders of one section's documents. A prompt's problem space keeps the name the editor typed, and no page. */
export function namedFolders(docs: Entry<Asset>[]): NamedFolder[] {
  const typed = docs.some((d) => sectionOf(d.body) === PROMPTS);
  const named = (side: Folder[]): NamedFolder[] => {
    const plain = onlyOrders(side);
    return side.map((f) => {
      const page = typed ? undefined : pageOf(docs, f);
      return {
        path: f.path, label: typed ? f.name : page?.body.title ?? inWords(plain ? unnumbered(f.name) : f.name), count: f.count,
        ...(page ? { page } : {}), children: named(f.children),
      };
    });
  };
  return named(folderTree(docs));
}

/** The way down to a folder, from the section's top: each folder above it, then the folder itself. */
export function folderTrail(folders: NamedFolder[], path: string | undefined): NamedFolder[] {
  const next = path ? folders.find((f) => path === f.path || path.startsWith(`${f.path}/`)) : undefined;
  return next ? [next, ...folderTrail(next.children, path)] : [];
}
