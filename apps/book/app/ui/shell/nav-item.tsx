'use client';
// A sidebar link that knows when you are on its page: it is marked, and announced as the current page.
// `primary` items (Now) carry an icon and a count; `top` items are a feature at the head of the tree; the rest
// (a feature's parts, a folder, the watch pages) are plain. A `heading` is a section's title.
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import type { ReactNode } from 'react';
import { isHere } from '../../../lib/book/nav-open';
import styles from './nav-item.module.css';

export type NavKind = 'primary' | 'top' | 'plain' | 'heading';
const KIND: Record<NavKind, string> = { primary: styles.primary, top: styles.top, plain: '', heading: styles.heading };

/** `exact`: only this address. `within`: this address or anything under it (a feature and its works). `also`: a second
 * address this entry stands for (a folder, when its row is its page). */
export function NavItem({ to, also, match = 'exact', kind = 'plain', children }: { to: string; also?: string; match?: 'exact' | 'within'; kind?: NavKind; children: ReactNode }) {
  const path = usePathname();
  const query = useSearchParams().toString();
  const on = [to, also].some((a) => a && isHere(a, path, query)) || (match === 'within' && path.startsWith(`${to}/`));
  return (
    <Link href={to} className={`${styles.item} ${KIND[kind]} ${on ? styles.on : ''}`} aria-current={on ? 'page' : undefined}>
      {children}
    </Link>
  );
}
