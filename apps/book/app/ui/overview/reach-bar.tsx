// How far a feature has come, as a thin bar and in words: its work done (green), under way (grey) and not started
// (a hairline), each segment as long as its share. The words say every number, so the colour is never alone.
import type { CSSProperties } from 'react';
import type { Reach } from '../../../lib/book/reach';
import type { Words } from '../../../lib/book/vocabulary';
import styles from './reach-bar.module.css';

export function ReachBar({ r, words }: { r: Reach; words: Words }) {
  const parts = [
    { n: r.done, word: words.states.done, look: styles.done },
    { n: r.underWay, word: words.states.now, look: styles.underway },
    { n: r.next, word: words.states.next, look: styles.next },
  ].filter((p) => p.n > 0);
  return (
    <span className={styles.reach}>
      <span className={styles.bar} aria-hidden>{parts.map((p) => <i key={p.word} className={p.look} style={{ '--share': p.n } as CSSProperties} />)}</span>
      <span className={styles.words}>{words.works(r.total)}: {parts.map((p) => `${p.n} ${p.word}`).join(' · ')}</span>
    </span>
  );
}
