'use client';
// Beside the desk: where the words stand (in the book, or only in this browser yet), saving, and copying. It keeps
// what the editor has not saved in this browser as they type, so closing the page loses nothing, and puts it back
// when they return. Words kept from before a later save are never put back unasked. Cmd/Ctrl+S saves. The form
// itself posts without any of this.
import { useEffect, useRef, useState } from 'react';
import { type Draft, type Words, draftStands, readDraft, sameWords } from '../../../lib/book/prompts';
import { Buttons, buttonLook } from '../parts/button';
import styles from './desk.module.css';

/** The draft a save in flight was made from (its key and base): cleared only once the book says it saved. */
const SAVING = 'galley-prompt:saving';
const FIELDS = ['folder', 'title', 'text'] as const;
type Field = HTMLInputElement | HTMLTextAreaElement;
type Stand = 'saved' | 'changed' | 'ask';

const fieldsOf = (form: string) => FIELDS.map((name) => (document.getElementById(form) as HTMLFormElement | null)?.elements.namedItem(name) as Field | null);
const read = (form: string, from: 'value' | 'defaultValue'): Words => {
  const [folder, title, text] = fieldsOf(form).map((f) => f?.[from] ?? '');
  return { folder, title, text };
};

export function DeskTools({ form, text, draft, base, savedAt, address, editor, saved }: {
  form: string; text: string; draft: string; base: string | null; savedAt?: string; address?: string; editor: boolean; saved: boolean;
}) {
  const [stand, setStand] = useState<Stand>('saved');
  const [copied, setCopied] = useState('');
  /** Words kept from before a later save, until the editor says what to do with them: nothing writes over them. */
  const kept = useRef<Draft | null>(null);
  /** What is on the desk and not in the book, so it can be kept if the desk is drawn again for a newer version. */
  const unsaved = useRef<Words | null>(null);

  const keep = (words: Words) => {
    const same = sameWords(words, read(form, 'defaultValue'));
    unsaved.current = same ? null : words;
    if (kept.current) return;
    if (same) localStorage.removeItem(draft);
    else localStorage.setItem(draft, JSON.stringify({ ...words, base }));
    setStand(same ? 'saved' : 'changed');
  };
  const fill = (words: Words) => {
    kept.current = null;
    fieldsOf(form).forEach((f, i) => { if (f) f.value = words[FIELDS[i]]; });
    keep(words);
  };

  useEffect(() => {
    const el = document.getElementById(form);
    if (!el || !editor) return;
    const saving = JSON.parse(sessionStorage.getItem(SAVING) ?? 'null') as { key: string; base: string | null } | null;
    sessionStorage.removeItem(SAVING);
    // Only the draft that was saved goes: one another tab has written over it since stays.
    if (saving && saved && readDraft(localStorage.getItem(saving.key))?.base === saving.base) localStorage.removeItem(saving.key);
    const found = readDraft(localStorage.getItem(draft));
    const stands = draftStands(found, base, read(form, 'defaultValue'));
    if (found && stands === 'restore') fill(found);
    if (found && stands === 'ask') { kept.current = found; setStand('ask'); }
    const onInput = () => keep(read(form, 'value'));
    const onSubmit = () => sessionStorage.setItem(SAVING, JSON.stringify({ key: draft, base }));
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 's') return;
      e.preventDefault();
      (el as HTMLFormElement).requestSubmit();
    };
    el.addEventListener('input', onInput);
    el.addEventListener('submit', onSubmit);
    document.addEventListener('keydown', onKey);
    return () => {
      el.removeEventListener('input', onInput);
      el.removeEventListener('submit', onSubmit);
      document.removeEventListener('keydown', onKey);
      // Drawn again for a newer version (saved in another tab): what was on this desk is kept, to be asked about.
      if (unsaved.current) localStorage.setItem(draft, JSON.stringify({ ...unsaved.current, base }));
    };
    // The desk is drawn again only when the prompt in the book changes: `base` says so.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form, draft, base, editor, saved]);

  const copy = async (what: string, words: string) => {
    // A browser that refuses the clipboard says nothing: the button simply does not answer "Copied".
    if (!(await navigator.clipboard.writeText(words).then(() => true, () => false))) return;
    setCopied(what);
    setTimeout(() => setCopied(''), 1600);
  };
  const line = stand === 'ask' ? 'This browser kept words you wrote before the last save.'
    : stand === 'changed' ? `${savedAt ? 'Changed since you saved.' : 'Not in the book yet.'} Your words are kept in this browser${address ? '; save them to copy the address' : ''}.`
      : savedAt ? `Saved to the book, ${savedAt}.` : 'Not in the book yet.';

  return (
    <div className={styles.tools}>
      {editor && <p className={styles.state} role="status">{line}</p>}
      {stand === 'ask' && (
        <Buttons>
          <button type="button" className={buttonLook('small')} onClick={() => kept.current && fill(kept.current)}>Bring them back</button>
          <button type="button" className={buttonLook('small')} onClick={() => { kept.current = null; keep(read(form, 'value')); }}>Let them go</button>
        </Buttons>
      )}
      {stand === 'changed' && (
        <Buttons><button type="button" className={buttonLook('small')} onClick={() => fill(read(form, 'defaultValue'))}>{savedAt ? 'Go back to the saved version' : 'Clear the desk'}</button></Buttons>
      )}
      <Buttons>
        {editor && <button type="submit" form={form} className={buttonLook('main')}>{savedAt ? 'Save this version' : 'Save the prompt'}</button>}
        <button type="button" className={buttonLook()} onClick={() => copy('prompt', (document.getElementById(text) as Field | null)?.value ?? '')}>
          {copied === 'prompt' ? 'Copied' : 'Copy the prompt'}
        </button>
        {address && (
          <button type="button" className={buttonLook()} disabled={stand !== 'saved'} onClick={() => copy('address', address)}>
            {copied === 'address' ? 'Copied' : 'Copy its address for an agent'}
          </button>
        )}
      </Buttons>
    </div>
  );
}
