// The book's sections beside the product: Research and Prompts, which every book has; Meetings, which a book has from its first
// meeting; and any section an agent defines (design, pitch decks). Each is a library of documents in folders, with
// tags. A section record renames or takes away a built-in section the same way it defines a new one. Pure.
import { PROMPTS, RESEARCH } from './asset-types';
import { MEETINGS } from './meeting-types';
import type { Icon } from './icons';
import type { Withdrawn } from './types';
import { type Current, entries } from './views';

export type Section = { title: string; slug: string; about?: string; icon?: Icon; withdrawn?: Withdrawn };

/** Research as every book has it before any record changes it. */
export const RESEARCH_SECTION: Section = {
  title: 'Research', slug: RESEARCH,
  about: 'The studies, interviews and comparisons behind the features: how the product came to be.',
};

/** Prompts as every book has it: the editor's own section, which no record renames or takes away. */
export const PROMPTS_SECTION: Section = {
  title: 'Prompts', slug: PROMPTS, icon: { name: 'pen-nib', weight: 'duotone', tone: 'purple' },
  about: 'What you write for agents to follow, kept by problem space.',
};

/** Meetings as a book has it before any record changes it: where each meeting's transcript is filed. */
export const MEETINGS_SECTION: Section = {
  title: 'Meetings', slug: MEETINGS, icon: { name: 'microphone', weight: 'duotone', tone: 'teal' },
  about: 'The calls and meetings recorded for this product, each kept whole.',
};

/** A section's slug: lower-case letters, digits and hyphens. "product" names the book's own features, so it is taken. */
export const SECTION_SLUG = /^[a-z0-9][a-z0-9-]{0,39}$/;
export const RESERVED_SECTIONS = new Set(['product']);

/** Every section the book may file into: the built-in ones as records changed them, then the rest as defined. */
function allSections(now: Current): Section[] {
  const defined = entries<Section>(now, 'section').map((s) => s.body);
  const builtIn = [RESEARCH_SECTION, PROMPTS_SECTION, MEETINGS_SECTION].map((b) => ({ ...b, ...(b.slug === PROMPTS ? {} : defined.find((s) => s.slug === b.slug)) }));
  const own = new Set(builtIn.map((b) => b.slug));
  return [...builtIn, ...defined.filter((s) => !own.has(s.slug))].filter((s) => !s.withdrawn);
}

/** Every section the book shows, in order: Research first (unless taken away), Prompts, Meetings once a meeting
 * arrives, then the rest as they were defined. */
export function sectionsOf(now: Current): Section[] {
  // A book that defined its own "meetings" section keeps it; the built-in one waits for the first meeting.
  const shown = now.has(`section:${MEETINGS}`) || [...now.values()].some((r) => r.kind === 'meeting');
  return allSections(now).filter((s) => s.slug !== MEETINGS || shown);
}

/** One section the book may file into, by its slug, whether or not it shows yet. */
export const sectionNamed = (now: Current, slug: string) => allSections(now).find((s) => s.slug === slug);
