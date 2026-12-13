// The small bar over selected words: bold, italic, struck through, code, and make it a variable.
import type { Editor } from '@tiptap/core';
import { BubbleMenu } from '@tiptap/react/menus';
import styles from './menus.module.css';

const MARKS = [
  { mark: 'bold', label: 'Bold', sign: 'B', run: (e: Editor) => e.chain().focus().toggleBold().run() },
  { mark: 'italic', label: 'Italic', sign: 'i', run: (e: Editor) => e.chain().focus().toggleItalic().run() },
  { mark: 'strike', label: 'Strike through', sign: 'S', run: (e: Editor) => e.chain().focus().toggleStrike().run() },
  { mark: 'code', label: 'Code', sign: '<>', run: (e: Editor) => e.chain().focus().toggleCode().run() },
] as const;

/** Wraps the selected words as {{a variable}}, when they sit in one block. */
const asVariable = (editor: Editor) => {
  const { from, to, $from, $to } = editor.state.selection;
  if (!$from.sameParent($to)) return;
  const words = editor.state.doc.textBetween(from, to, ' ').trim();
  if (words) editor.chain().focus().insertContentAt({ from, to }, `{{${words}}}`).run();
};

export function SelectionBar({ editor }: { editor: Editor }) {
  return (
    <BubbleMenu editor={editor} className={styles.bar} role="toolbar" aria-label="Mark the selected words">
      {MARKS.map((m) => (
        <button key={m.mark} type="button" aria-label={m.label} title={m.label} aria-pressed={editor.isActive(m.mark)}
          className={editor.isActive(m.mark) ? `${styles.mark} ${styles.on}` : styles.mark} onClick={() => m.run(editor)}>{m.sign}</button>
      ))}
      <button type="button" className={styles.mark} onClick={() => asVariable(editor)}>{'{{ }}'} Variable</button>
    </BubbleMenu>
  );
}
