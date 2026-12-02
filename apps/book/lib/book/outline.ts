// What a book is about, in a few lines: its title, what it does, and its features. The sorting agent reads this, and
// only this, to choose a meeting's book. Pure.
import type { Feature } from './types';
import { type Current, entries } from './views';

export type Outline = { book: string; title: string; about: string; features: { title: string; about: string }[] };

export function outlineOf(book: string, now: Current): Outline {
  const project = now.get('project')?.body as { title?: string; forWriter?: string } | undefined;
  const features = entries<Feature>(now, 'feature').filter((f) => !f.body.withdrawn).map((f) => ({ title: f.body.title, about: f.body.forWriter }));
  return { book, title: project?.title ?? book, about: project?.forWriter ?? '', features };
}
