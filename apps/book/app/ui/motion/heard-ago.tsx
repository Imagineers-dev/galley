'use client';
// How long since an agent was last heard, kept true as the minutes pass: the page redraws only when the book changes,
// so this counts on its own. Working now for ten minutes after it was heard, then "last heard", then no word since.
// It first draws as the server did (`shownAt`), so the page matches, then follows the browser's clock. A line an agent
// said counts the same way from when it was said.
import { useEffect, useState } from 'react';
import { NOW_FOR_MINUTES, SHOWN_FOR_MINUTES } from '../../../lib/book/heard';
import { StatusDot } from '../parts/status';
import styles from './heard-ago.module.css';

const TICK_MS = 30_000;

/** The browser's clock, ticking: the server's (`shownAt`) on the first draw, so the page matches. */
function useNow(shownAt: string): number {
  const [now, setNow] = useState(() => Date.parse(shownAt));
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, []);
  return now;
}

const minutesSince = (now: number, then: string) => Math.max(0, Math.floor((now - Date.parse(then)) / 60_000));

export function HeardAgo({ heard, at, shownAt }: { heard: string; at: string; shownAt: string }) {
  const minutes = minutesSince(useNow(shownAt), heard);
  if (minutes < NOW_FOR_MINUTES) return <span className={styles.now}><StatusDot status="underway" /> working now</span>;
  if (minutes < SHOWN_FOR_MINUTES) return <span className={styles.quiet}>last heard {minutes} min ago</span>;
  return <span className={styles.quiet}>no word since {at}</span>;
}

/** How long ago a line was said: live for ten minutes, then plainly quiet, so an old line never looks like work going on. */
export function SaidAgo({ said, shownAt }: { said: string; shownAt: string }) {
  const minutes = minutesSince(useNow(shownAt), said);
  if (minutes >= NOW_FOR_MINUTES) return <span className={styles.quiet}>no word for {minutes} min</span>;
  return <span className={styles.now}><StatusDot status="underway" /> {minutes ? `said ${minutes} min ago` : 'said just now'}</span>;
}
