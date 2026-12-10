// The templates agents start from, one per kind of writing, served by book_guide({ template }). Each says what the
// reader needs from that kind, in what order, and gives a whole HTML file built from the house style for writing
// (app/styles/writing.css), so a paper or a document reads well before the agent styles anything.
import { INTENT } from './intent';
import { NOTES } from './notes';
import { PLAN } from './plan';
import { RESEARCH } from './research';
import { SPEC } from './spec';

export type Template = {
  /** What it is, in the editor's words. */
  name: string;
  /** The tool call that writes it. */
  writeWith: string;
  /** What makes this kind good: what the reader needs, in order, and what to leave out. */
  guidance: string;
  /** A whole file to start from: replace every sample with the real thing, and cut any part that does not apply. */
  html: string;
};

export const TEMPLATE_KINDS = ['intent', 'spec', 'plan', 'research', 'notes'] as const;
export type TemplateKind = (typeof TEMPLATE_KINDS)[number];

export const TEMPLATES: Record<TemplateKind, Template> = { intent: INTENT, spec: SPEC, plan: PLAN, research: RESEARCH, notes: NOTES };
