// What the desk's editor is made of: blocks (headings, lists, to-dos, quotes, code, dividers), read from and written
// back as Markdown, so a prompt in the book is text any agent reads; and {{variables}}, which stay plain text in the
// prompt and are only marked on screen.
import { Extension } from '@tiptap/core';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { Placeholder } from '@tiptap/extensions';
import { Markdown } from '@tiptap/markdown';
import type { Node } from '@tiptap/pm/model';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import StarterKit from '@tiptap/starter-kit';

/** A variable in a prompt: {{anything on one line}}. */
const VARIABLE = /\{\{[^{}\n]+\}\}/g;

const marked = (doc: Node, className: string) => {
  const found: Decoration[] = [];
  doc.descendants((node, pos) => {
    if (!node.isText || !node.text) return;
    for (const m of node.text.matchAll(VARIABLE)) found.push(Decoration.inline(pos + m.index, pos + m.index + m[0].length, { class: className }));
  });
  return DecorationSet.create(doc, found);
};

/** Marks every {{variable}} with a class, without changing the text. */
const variables = (className: string) => Extension.create({
  name: 'variables',
  addProseMirrorPlugins: () => [new Plugin({
    key: new PluginKey('variables'),
    state: { init: (_, { doc }) => marked(doc, className), apply: (tr, old) => (tr.docChanged ? marked(tr.doc, className) : old) },
    props: { decorations(state) { return this.getState(state); } },
  })],
});

export const editorKit = (variableClass: string) => [
  // Underline has no Markdown; a link is followed from the book's pages, not from the desk.
  StarterKit.configure({ underline: false, link: { openOnClick: false } }),
  TaskList,
  TaskItem.configure({ nested: true }),
  // A line break typed in a prompt is kept as one.
  Markdown.configure({ markedOptions: { gfm: true, breaks: true } }),
  Placeholder.configure({ placeholder: 'Write the prompt, or press / for blocks' }),
  variables(variableClass),
];
