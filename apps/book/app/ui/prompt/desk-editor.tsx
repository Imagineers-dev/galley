'use client';
// The desk: one column to write a prompt in. A quiet line on top (its problem space, where the words stand, copying),
// the title, then the prompt as blocks: type "/" for a block, select words to mark them, and Markdown typed as you
// go ("# ", "- ", "1. ", "> ") becomes the block it means. It saves by itself (use-saving.ts).
import { EditorContent, useEditor } from '@tiptap/react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { PromptStart } from '../../../lib/book/prompt-starts';
import { type Words, asWritten, forEditor, promptAddress } from '../../../lib/book/prompts';
import { buttonLook } from '../parts/button';
import { ReaderOnly } from '../parts/sheet';
import styles from './desk.module.css';
import { editorKit } from './editor-kit';
import { SelectionBar } from './selection-bar';
import { SlashMenu } from './slash-menu';
import { type Stand, useSaving } from './use-saving';

const STAND_WORDS: Record<Exclude<Stand['is'], 'failed'>, string> = {
  new: '', edited: 'Saving when you pause', saving: 'Saving', saved: 'Saved to the book',
  moved: 'This prompt changed in another window.',
};
const KIT = editorKit(styles.variable);
const SPACES = 'prompt-spaces';

export function DeskEditor({ book, saveTo, id, at, words, spaces, starts, editable }: {
  book: string; saveTo: string; id?: string; at?: string; words: Words; spaces: string[]; starts: PromptStart[]; editable: boolean;
}) {
  const router = useRouter();
  const saving = useSaving({ book, saveTo, id, at, initial: words });
  const [away, setAway] = useState(true);
  const [head, setHead] = useState({ folder: words.folder, title: words.title });
  const [copied, setCopied] = useState('');
  const [empty, setEmpty] = useState(!words.text.trim());
  const tell = (next: Partial<Words>) => {
    const all = { ...head, text: editor ? asWritten(editor.getMarkdown()) : words.text, ...next };
    setHead({ folder: all.folder, title: all.title });
    setEmpty(!all.text.trim());
    saving.changed(all);
  };
  const put = (w: Words) => {
    setHead({ folder: w.folder, title: w.title });
    editor?.commands.setContent(forEditor(w.text), { contentType: 'markdown' });
    tell(w);
  };
  const editor = useEditor({
    extensions: KIT, content: forEditor(words.text), contentType: 'markdown', editable, immediatelyRender: false, shouldRerenderOnTransaction: true,
    editorProps: { attributes: { class: `writing ${styles.page}`, 'aria-label': 'The prompt' } },
    // Words this browser kept over the version in the book come back as the desk opens, and are saved.
    onCreate: ({ editor: e }) => { const back = saving.settle(asWritten(e.getMarkdown())); if (back) queueMicrotask(() => put(back)); },
    onUpdate: ({ editor: e }) => tell({ text: asWritten(e.getMarkdown()) }),
    onFocus: () => setAway(false),
    onBlur: () => { saving.flush(); setAway(true); },
  });
  const { stand, kept } = saving;
  // A new prompt, once saved, moves to its own page when the editor has left the writing: never under the cursor.
  useEffect(() => {
    if (id || !away || stand.is !== 'saved' || !saving.movedTo()) return;
    const leave = setTimeout(() => router.replace(saving.movedTo()), 600);
    return () => clearTimeout(leave);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, away, stand.is]);
  const copy = async (what: string, text: string) => {
    if (!(await navigator.clipboard.writeText(text).then(() => true, () => false))) return;
    setCopied(what);
    setTimeout(() => setCopied(''), 1600);
  };
  const address = saving.address();
  const choice = (label: string, run: () => void) => <button type="button" className={buttonLook('small')} onClick={run}>{label}</button>;

  return (
    <div className={styles.desk}>
      <div className={styles.top}>
        <label className={styles.grow}><ReaderOnly>Problem space</ReaderOnly>
          <input className={styles.space} list={SPACES} value={head.folder} readOnly={!editable} placeholder="Problem space" autoComplete="off"
            onChange={(e) => tell({ folder: e.target.value })} onFocus={() => setAway(false)} onBlur={() => { saving.flush(); setAway(true); }} />
        </label>
        <datalist id={SPACES}>{spaces.map((s) => <option key={s} value={s} />)}</datalist>
        {editable && <span className={stand.is === 'failed' ? styles.failed : styles.state} role="status">{kept ? 'This browser kept words you had not saved.' : stand.is === 'failed' ? stand.why : STAND_WORDS[stand.is]}</span>}
        {stand.is === 'moved' && <>{choice('Keep my words', saving.keepMine)}{choice('Take the newer version', () => { saving.answered(); window.location.reload(); })}</>}
        {kept && <>{choice('Bring them back', () => { saving.answered(); put(kept); })}{choice('Let them go', saving.answered)}</>}
        {stand.is === 'failed' && choice('Try again', saving.flush)}
        <button type="button" className={buttonLook('quiet')} disabled={empty} onClick={() => copy('prompt', editor ? asWritten(editor.getMarkdown()) : '')}>{copied === 'prompt' ? 'Copied' : 'Copy'}</button>
        {address && <button type="button" className={buttonLook('quiet')} disabled={stand.is !== 'saved'} onClick={() => copy('address', promptAddress(book, address, head.title || 'this prompt'))}>{copied === 'address' ? 'Copied' : 'Copy its address for an agent'}</button>}
      </div>
      <label><ReaderOnly>Title</ReaderOnly>
        <textarea className={styles.title} rows={1} value={head.title} readOnly={!editable} placeholder="Untitled" maxLength={200}
          onChange={(e) => tell({ title: e.target.value.replace(/\n/g, ' ') })} onFocus={() => setAway(false)} onBlur={() => { saving.flush(); setAway(true); }}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); editor?.view.focus(); } }} />
      </label>
      {editable && empty && starts.length > 0 && (
        <p className={styles.starts}>Start from
          {starts.map((s) => <button key={s.slug} type="button" className={buttonLook('small')} title={s.about} onClick={() => put({ folder: head.folder, title: head.title || s.title, text: s.text })}>{s.title}</button>)}
        </p>
      )}
      <EditorContent editor={editor} />
      {editor && editable && <><SlashMenu editor={editor} /><SelectionBar editor={editor} /></>}
    </div>
  );
}
