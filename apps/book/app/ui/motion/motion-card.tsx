// One piece of work in motion, as a card: its feature, its title, who is on it now, where it stands on its eight
// stages and on its parts, and what is next for it. The whole card opens the work.
import type { Motion } from '../../../lib/book/diary-now';
import { PARTS_WORDS, partTrack } from '../../../lib/book/parts';
import type { OnWork } from '../../../lib/book/working';
import { href } from '../../../lib/routes';
import { Card, CardTitle } from '../parts/card';
import { Label } from '../parts/section';
import { StageTrack } from '../stage-track';
import { OnWorkLine } from './on-work';
import styles from './motion-card.module.css';

/** `on` and `shownAt` come together: who is on the piece now, and the moment the page was drawn. */
export function MotionCard({ book, m, on = [], shownAt }: { book: string; m: Motion; on?: OnWork[]; shownAt?: string }) {
  return (
    <Card href={href.work(book, m.id)} flat={m.state === 'next'}>
      <span className={styles.card}>
        <Label as="span" gap="none">{m.feature}</Label>
        <CardTitle>{m.title}</CardTitle>
        {m.progress && <span className={styles.more}>{m.progress}</span>}
        {shownAt && on.map((o) => <OnWorkLine key={o.who} on={o} shownAt={shownAt} />)}
        {m.steps.length > 0 && <StageTrack stages={m.steps} />}
        {m.parts && <span className={styles.more}>Parts · {m.parts.done} of {m.parts.parts.length} done{m.parts.stale ? ` · ${PARTS_WORDS.stale}` : ''}</span>}
        {m.parts && <StageTrack stages={partTrack(m.parts)} label="Its parts" />}
        {!m.parts && m.state === 'now' && m.steps.length > 0 && <span className={styles.more}>{PARTS_WORDS.none}</span>}
        {m.next[0] && <span className={styles.next}><b className={styles.nextWord}>Next:</b> {m.next[0]}</span>}
        {m.next.length > 1 && <span className={styles.more}>+{m.next.length - 1} more next</span>}
      </span>
    </Card>
  );
}
