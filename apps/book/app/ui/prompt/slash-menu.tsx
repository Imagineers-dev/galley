// The "/" menu: type a slash where you are writing and choose a block. Letters after the slash narrow the list;
// arrows move, Enter chooses, Escape closes. It sits under the cursor and reads nothing but the editor.
import type { Editor, Range } from '@tiptap/core';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { type Block, blocksFor } from './blocks';
import styles from './menus.module.css';

type Open = { range: Range; typed: string; left: string; top: string; above: boolean };

/** The room the open menu needs under the cursor; with less, it opens above. */
const ROOM = 340;

/** The slash being typed at the cursor, if there is one: at the start of a block, outside code ("and/or" is words). */
function slashAt(editor: Editor): Open | null {
  const { selection } = editor.state;
  const { $from, empty } = selection;
  if (!empty || !editor.isFocused || $from.parent.type.spec.code) return null;
  const before = $from.parent.textBetween(0, $from.parentOffset, undefined, '￼');
  const found = /^\/([a-z-]{0,20})$/i.exec(before);
  if (!found) return null;
  const from = $from.pos - found[1].length - 1;
  const box = editor.view.coordsAtPos(from);
  const above = box.bottom + ROOM > window.innerHeight;
  return { range: { from, to: $from.pos }, typed: found[1], left: `${box.left}px`, top: `${above ? box.top : box.bottom}px`, above };
}

export function SlashMenu({ editor }: { editor: Editor }) {
  const [open, setOpen] = useState<Open | null>(null);
  const [on, setOn] = useState(0);
  const chosen = useRef<HTMLButtonElement>(null);
  useEffect(() => chosen.current?.scrollIntoView({ block: 'nearest' }), [on]);
  const shown = open ? blocksFor(open.typed) : [];
  const choose = (block: Block | undefined) => {
    if (open && block) block.run(editor, open.range);
    setOpen(null);
  };

  useEffect(() => {
    const read = () => { setOpen(slashAt(editor)); setOn(0); };
    const close = () => setOpen(null);
    editor.on('transaction', read);
    editor.on('blur', close);
    document.addEventListener('scroll', close, true);
    return () => {
      editor.off('transaction', read);
      editor.off('blur', close);
      document.removeEventListener('scroll', close, true);
    };
  }, [editor]);

  useEffect(() => {
    if (!open || !shown.length) return;
    // Before the editor reads the key, so Enter chooses a block instead of breaking the line.
    const onKey = (e: KeyboardEvent) => {
      const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
      // A key that finishes a word in an input method is not a choice.
      if (e.isComposing || (!step && e.key !== 'Enter' && e.key !== 'Escape')) return;
      e.preventDefault();
      e.stopPropagation();
      if (step) setOn((n) => (n + step + shown.length) % shown.length);
      else if (e.key === 'Enter') choose(shown[on]);
      else setOpen(null);
    };
    const dom = editor.view.dom;
    dom.addEventListener('keydown', onKey, true);
    return () => dom.removeEventListener('keydown', onKey, true);
  });

  if (!open || !shown.length) return null;
  return (
    <div className={open.above ? `${styles.slash} ${styles.above}` : styles.slash} role="listbox" aria-label="Blocks" style={{ '--left': open.left, '--top': open.top } as CSSProperties}>
      {shown.map((b, i) => (
        // Chosen on mouse down, so the editor keeps the cursor.
        <button key={b.name} ref={i === on ? chosen : undefined} type="button" role="option" aria-selected={i === on} className={i === on ? `${styles.block} ${styles.on}` : styles.block}
          onMouseEnter={() => setOn(i)} onMouseDown={(e) => { e.preventDefault(); choose(b); }}>
          <span className={styles.name}>{b.name}</span><span className={styles.hint}>{b.hint}</span>
        </button>
      ))}
    </div>
  );
}
