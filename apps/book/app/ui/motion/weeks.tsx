// The work week by week: a row for each week with what began and what was finished, each as a bar against the busiest
// week, and how much was under way when the week ended. Every number is said in words; the bars only show the shape.
import type { CSSProperties } from 'react';
import { dayBrief } from '../../../lib/book/format';
import type { Weeks } from '../../../lib/book/weeks';
import { days } from '../../../lib/book/vocabulary';
import { Section } from '../parts/section';
import styles from './weeks.module.css';

/** How many pieces of work, counted in the book's own words. */
type Count = (n: number) => string;

function Bar({ n, most, look }: { n: number; most: number; look: string }) {
  return (
    <span className={styles.cell}>
      <span className={styles.track}><i className={look} style={{ '--share': most ? n / most : 0 } as CSSProperties} /></span>
      <span className={styles.number}>{n}</span>
    </span>
  );
}

/** How long finished work took, in words: the typical piece is the middle one. */
function took(w: Weeks, pieces: Count): string {
  if (w.took === null) return 'No work was finished in these weeks.';
  const length = w.took === 0 ? 'on the day it began' : `${days(w.took)} after it began`;
  return w.finishedIn === 1 ? `${pieces(1)} was finished in these weeks, ${length}.` : `${pieces(w.finishedIn)} were finished in these weeks; the typical one was done ${length}.`;
}

function summary(w: Weeks, pieces: Count): string {
  if (!w.doneBefore) return took(w, pieces);
  return `${took(w, pieces)} ${pieces(w.doneBefore)} ${w.doneBefore === 1 ? 'was' : 'were'} recorded already finished, so no week counts ${w.doneBefore === 1 ? 'it' : 'them'}.`;
}

export function WeeksSection({ w, pieces }: { w: Weeks; pieces: Count }) {
  const most = Math.max(1, ...w.weeks.flatMap((x) => [x.started, x.finished]));
  return (
    <Section title="Week by week" lede="What began and what was finished each week, and how much was under way when the week ended." count={summary(w, pieces)}>
      <table className={styles.table}>
        <thead>
          <tr><th scope="col">Week of</th><th scope="col">Began</th><th scope="col">Finished</th><th scope="col">Under way at its end</th></tr>
        </thead>
        <tbody>
          {w.weeks.map((x) => (
            <tr key={x.from}>
              <th scope="row">{dayBrief(x.from)}</th>
              <td><Bar n={x.started} most={most} look={styles.began} /></td>
              <td><Bar n={x.finished} most={most} look={styles.finished} /></td>
              <td className={styles.number}>{x.underWay}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Section>
  );
}
