'use client';
// How long since an agent was last heard, kept true as the minutes pass: the page redraws only when the book changes,
// so this counts on its own. Working now for ten minutes after it was heard, then "last heard", then no word since.
// It first draws as the server did (`shownAt`), so the page matches, then follows the browser's clock.
import { useEffect, useState } from 'react';
import { NOW_FOR_MINUTES, SHOWN_FOR_MINUTES } from '../../../lib/book/heard';
import { StatusDot } from '../parts/status';
import styles from './heard-ago.module.css';

const TICK_MS = 30_000;

export function HeardAgo({ heard, at, shownAt }: { heard: string; at: string; shownAt: string }) {
  const [now, setNow] = useState(() => Date.parse(shownAt));
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, []);
  const minutes = Math.max(0, Math.floor((now - Date.parse(heard)) / 60_000));
  if (minutes < NOW_FOR_MINUTES) return <span className={styles.now}><StatusDot status="underway" /> working now</span>;
  if (minutes < SHOWN_FOR_MINUTES) return <span className={styles.quiet}>last heard {minutes} min ago</span>;
  return <span className={styles.quiet}>no word since {at}</span>;
}
