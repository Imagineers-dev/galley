'use client';
// Hide or show the book's sidebar, keeping the choice in a cookie so the next page opens the same way without a
// flicker. Hiding in place keeps where you scrolled and anything you were typing.
import { SIDEBAR_COOKIE } from '../../../lib/sidebar';
import styles from './sidebar-toggle.module.css';

const YEAR = 365 * 86_400;
const PANEL = 'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2M9 4v16';

export function SidebarToggle({ place }: { place: 'canvas' | 'page' }) {
  const hide = place === 'canvas';
  const label = hide ? 'Hide sidebar' : 'Show sidebar';
  const toggle = () => {
    const root = document.documentElement;
    if (hide) {
      root.dataset.sidebar = 'hidden';
      document.cookie = `${SIDEBAR_COOKIE}=hidden; path=/; max-age=${YEAR}; samesite=lax`;
    } else {
      delete root.dataset.sidebar;
      document.cookie = `${SIDEBAR_COOKIE}=; path=/; max-age=0; samesite=lax`;
    }
    document.querySelector<HTMLButtonElement>(`[data-sidebar-toggle="${hide ? 'show' : 'hide'}"]`)?.focus();
  };
  return (
    <button
      type="button"
      onClick={toggle}
      data-sidebar-toggle={hide ? 'hide' : 'show'}
      className={`${styles.button} ${hide ? styles.canvas : styles.page}`}
      aria-label={label}
      title={label}
    >
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d={PANEL} />
      </svg>
    </button>
  );
}
