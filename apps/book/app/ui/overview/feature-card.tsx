// A top-level feature as a card on a book's overview, carrying its parts inside it, so the overview fills the window
// in columns rather than one strip. Each says where it stands, whether work in it is under way, and how far its work
// has come, counting the work of its parts with its own.
import Link from 'next/link';
import { reach } from '../../../lib/book/reach';
import { type Current, type FeatureNode, flatten } from '../../../lib/book/views';
import { wordsOf } from '../../../lib/book/vocabulary';
import { href } from '../../../lib/routes';
import { Card } from '../parts/card';
import { StatusPill } from '../parts/status';
import { ReachBar } from './reach-bar';
import styles from './feature-card.module.css';

function Line({ now, node, part }: { now: Current; node: FeatureNode; part: boolean }) {
  const r = reach(now, flatten([node]).map((n) => n.id));
  return (
    <>
      <div className={styles.top}>
        <span className={part ? styles.partTitle : styles.title}>{node.body.title}</span>
        {r.underWay > 0 && <StatusPill status="underway">under way</StatusPill>}
      </div>
      <p className={part ? styles.standingSmall : styles.standing}>{node.body.standing ?? node.body.forWriter}</p>
      {r.total > 0 && <ReachBar r={r} words={wordsOf(now)} />}
    </>
  );
}

export function FeatureCard({ book, now, node }: { book: string; now: Current; node: FeatureNode }) {
  return (
    <Card flush>
      <Link href={href.feature(book, node.id)} className={styles.head}><Line now={now} node={node} part={false} /></Link>
      {node.children.length > 0 && (
        <div className={styles.parts}>
          {node.children.map((c) => <Link key={c.id} href={href.feature(book, c.id)} className={styles.part}><Line now={now} node={c} part /></Link>)}
        </div>
      )}
    </Card>
  );
}
