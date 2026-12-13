// The blocks the desk's "/" menu offers, and what each does where the cursor is. `range` is the "/" and the letters
// typed after it, which the block replaces.
import type { Editor, Range } from '@tiptap/core';

export type Block = { name: string; hint: string; find: string; run: (editor: Editor, range: Range) => void };

const at = (editor: Editor, range: Range) => editor.chain().focus().deleteRange(range);

export const BLOCKS: Block[] = [
  { name: 'Text', hint: 'Plain writing', find: 'text paragraph plain', run: (e, r) => at(e, r).setParagraph().run() },
  { name: 'Heading', hint: 'A section of the prompt', find: 'heading h1 title section', run: (e, r) => at(e, r).setHeading({ level: 2 }).run() },
  { name: 'Small heading', hint: 'A label over a part', find: 'heading h2 h3 small label', run: (e, r) => at(e, r).setHeading({ level: 3 }).run() },
  { name: 'Bulleted list', hint: 'Points in no order', find: 'bullet list unordered points', run: (e, r) => at(e, r).toggleBulletList().run() },
  { name: 'Numbered list', hint: 'Steps in order', find: 'number list ordered steps', run: (e, r) => at(e, r).toggleOrderedList().run() },
  { name: 'To-do list', hint: 'Things to tick off', find: 'todo task check list', run: (e, r) => at(e, r).toggleTaskList().run() },
  { name: 'Quote', hint: 'Words to set apart', find: 'quote blockquote example', run: (e, r) => at(e, r).toggleBlockquote().run() },
  { name: 'Code', hint: 'Text kept exactly as typed', find: 'code block json example output', run: (e, r) => at(e, r).toggleCodeBlock().run() },
  { name: 'Divider', hint: 'A line between parts', find: 'divider line rule hr separator', run: (e, r) => at(e, r).setHorizontalRule().run() },
  { name: 'Variable', hint: 'A place to fill in: {{name}}', find: 'variable placeholder slot fill', run: (e, r) => at(e, r).insertContent('{{name}}').run() },
];

/** The blocks whose name or other words start with what was typed after "/". */
export const blocksFor = (typed: string) => {
  const q = typed.trim().toLowerCase();
  return q ? BLOCKS.filter((b) => `${b.name} ${b.find}`.toLowerCase().split(' ').some((w) => w.startsWith(q))) : BLOCKS;
};
