// Saving a prompt by itself as the editor writes: a moment after they pause, and when they leave the page of writing.
// Until the book has the words they are also kept in this browser, so closing the window loses nothing. A save made
// over a version the book has moved on from is refused, and the editor chooses which words stand.
import { useEffect, useRef, useState } from 'react';
import { type Words, draftKey, draftStands, readDraft, sameWords } from '../../../lib/book/prompts';

export type Stand = { is: 'new' | 'edited' | 'saving' | 'saved' | 'moved' } | { is: 'failed'; why: string };
type Told = { id: string; at: string; to: string } | { refused: string[]; moved?: boolean };

const PAUSE_MS = 1200;
const UNREACHED: Told = { refused: ['The book could not be reached. Your words are kept in this browser.'] };
const EMPTY = 'A prompt with no words is not saved. To remove it, take it out of the book.';

export function useSaving({ book, saveTo, id, at, initial }: { book: string; saveTo: string; id?: string; at?: string; initial: Words }) {
  const [stand, setStand] = useState<Stand>({ is: id ? 'saved' : 'new' });
  /** Words this browser held from before a later save: nothing writes over them until the editor has answered. */
  const [kept, setKept] = useState<Words | null>(null);
  const now = useRef({ id, base: at ?? null, saved: initial, latest: initial, flying: false, asking: false, alive: true, to: '' });
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const key = () => draftKey(book, now.current.id ?? 'new');
  const say = (next: Stand) => { if (now.current.alive) setStand(next); };

  async function save(over = false) {
    const s = now.current;
    const words = s.latest;
    if (s.flying || (!over && sameWords(words, s.saved))) return;
    if (!words.text.trim()) return say(s.id ? { is: 'failed', why: EMPTY } : { is: 'edited' });
    s.flying = true;
    say({ is: 'saving' });
    const body = new FormData();
    for (const [name, value] of Object.entries({ prompt: '1', ...words, ...(s.id ? { document: s.id } : {}), ...(s.base && !over ? { base: s.base } : {}) })) body.set(name, value);
    // Anything but the book's own answer (no network, a page instead of JSON) is a save that did not happen.
    const told = await fetch(saveTo, { method: 'POST', body, headers: { Accept: 'application/json' } }).then((r) => r.json() as Promise<Told>).catch(() => UNREACHED);
    s.flying = false;
    if ('refused' in told) return say(told.moved ? { is: 'moved' } : { is: 'failed', why: told.refused.join(' ') });
    if (!s.asking) localStorage.removeItem(key());
    Object.assign(s, { id: told.id, base: told.at, to: told.to, saved: words });
    if (sameWords(s.latest, words)) return say({ is: 'saved' });
    changed(s.latest);
  }

  /** The desk tells what it holds now, after every change. */
  function changed(words: Words) {
    const s = now.current;
    s.latest = words;
    clearTimeout(timer.current);
    const same = sameWords(words, s.saved);
    if (!s.asking && same) localStorage.removeItem(key());
    if (!s.asking && !same) localStorage.setItem(key(), JSON.stringify({ ...words, base: s.base }));
    if (same) return say({ is: s.id ? 'saved' : 'new' });
    say({ is: 'edited' });
    timer.current = setTimeout(() => void save(), PAUSE_MS);
  }

  /** What the editor reads its words as, once it has them: the same Markdown may be written two ways. */
  function settle(text: string): Words | null {
    const s = now.current;
    s.saved = { ...s.saved, text };
    s.latest = { ...s.latest, text };
    const draft = readDraft(localStorage.getItem(key()));
    const stands = draftStands(draft, s.base, s.saved);
    if (draft && stands === 'ask') { s.asking = true; setKept(draft); }
    return draft && stands === 'restore' ? draft : null;
  }

  // Leaving the desk saves what is on it; nothing is said to a desk that is gone.
  useEffect(() => {
    const s = now.current;
    s.alive = true;
    return () => { clearTimeout(timer.current); void save(); s.alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    stand, kept, changed, settle, address: () => now.current.id, movedTo: () => now.current.to,
    flush: () => { clearTimeout(timer.current); void save(); },
    keepMine: () => void save(true),
    /** The editor has answered about the kept words: they are let go of (the desk puts them back first, if asked to). */
    answered: () => { localStorage.removeItem(key()); now.current.asking = false; setKept(null); },
  };
}
