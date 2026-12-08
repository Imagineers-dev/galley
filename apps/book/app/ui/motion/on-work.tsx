// An agent on a piece of work, in one line: who, the part it is on, what it said it is doing, and when it was heard.
import { timeOfDay } from '../../../lib/book/format';
import { type OnWork, partWords } from '../../../lib/book/working';
import { HeardAgo } from './heard-ago';
import styles from './on-work.module.css';

export function OnWorkLine({ on, shownAt }: { on: OnWork; shownAt: string }) {
  return (
    <span className={styles.on}>
      <span className={styles.top}><b className={styles.who}>{on.who}</b> · {partWords(on)} <HeardAgo heard={on.heard} at={timeOfDay(on.heard)} shownAt={shownAt} /></span>
      <span className={styles.line}>{on.line}</span>
    </span>
  );
}
