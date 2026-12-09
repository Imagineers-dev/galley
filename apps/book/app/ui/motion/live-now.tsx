// What is being worked on right now, first on the book's front page: one card for each piece an agent or a script has
// spoken of in the last quarter of an hour, the latest first, with the part under way, the line and how long ago it
// was said. Nothing is drawn when nobody has spoken; a line ten minutes old says so instead of looking live.
import { titleOf, type Current } from '../../../lib/book/views';
import { type Working, liveWorks, partWords } from '../../../lib/book/working';
import { href } from '../../../lib/routes';
import { Card, CardTitle } from '../parts/card';
import { Label } from '../parts/section';
import { Flow } from '../parts/sheet';
import { Meta } from '../parts/text';
import { SaidAgo } from './heard-ago';
import styles from './live-now.module.css';

export function LiveNow({ book, now, w, shownAt }: { book: string; now: Current; w: Working; shownAt: string }) {
  const works = liveWorks(w);
  if (works.length === 0) return null;
  return (
    <section className={styles.live} aria-label="In progress now">
      <Flow>
        {works.map(({ work, on }) => (
          <Card key={work} href={href.work(book, work)}>
            <span className={styles.card}>
              <Label as="span" gap="none">In progress now</Label>
              <CardTitle>{titleOf(now, work)}</CardTitle>
              {on.map((o) => (
                <span key={o.who} className={styles.said}>
                  <span className={styles.part}>{partWords(o)}</span>
                  <span className={styles.line}>{o.line}</span>
                  <span className={styles.foot}><Meta as="span">{o.who}</Meta><SaidAgo said={o.said} shownAt={shownAt} /></span>
                </span>
              ))}
            </span>
          </Card>
        ))}
      </Flow>
    </section>
  );
}
