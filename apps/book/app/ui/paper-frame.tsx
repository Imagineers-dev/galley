'use client';
// A visual HTML paper, rendered in an opaque sandboxed frame (no access to the book's origin, no modals, no network).
// It sizes itself to the paper's height, follows the book's Day/Night switch live, and scrolls the book's panel to #pN
// when the reader follows a ¶ link from "Not covered yet", the agents' translation, or the Tests page.
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { PAPER_SANDBOX_TOKENS } from '../../lib/book/file-types';
import { Button } from './parts/button';
import styles from './paper-frame.module.css';

const MIN_HEIGHT = 120;
const MAX_HEIGHT = 24_000;
const BELOW_CRUMBS = 84;

function findScroller(el: HTMLElement): HTMLElement | null {
  for (let cur = el.parentElement; cur; cur = cur.parentElement) {
    if (/(?:auto|scroll)/.test(getComputedStyle(cur).overflowY) && cur.scrollHeight > cur.clientHeight) return cur;
  }
  return null;
}

export function PaperFrame({ src, title }: { src: string; title: string }) {
  const [height, setHeight] = useState(480);
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    setHeight(480);
    const post = (msg: Record<string, unknown>) => frame.current?.contentWindow?.postMessage(msg, '*');
    const syncTheme = () => post({ type: 'galley:theme', theme: document.documentElement.dataset.theme ?? '' });
    const gotoHash = (hash: string) => {
      if (/^#p\d+$/.test(hash)) post({ type: 'galley:goto', id: hash.slice(1) });
    };

    const onMessage = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || !e.data || typeof e.data !== 'object') return;
      const data = e.data as { type?: string; height?: number; y?: number };
      if (data.type === 'galley:height' && typeof data.height === 'number' && Number.isFinite(data.height)) {
        setHeight(Math.max(MIN_HEIGHT, Math.min(MAX_HEIGHT, Math.ceil(data.height))));
      } else if (data.type === 'galley:ready') {
        syncTheme();
        gotoHash(window.location.hash);
      } else if (data.type === 'galley:anchor-y' && typeof data.y === 'number' && Number.isFinite(data.y) && frame.current) {
        const frameRect = frame.current.getBoundingClientRect();
        const scroller = findScroller(frame.current);
        if (scroller) {
          const scrollerTop = scroller.getBoundingClientRect().top;
          scroller.scrollTo({ top: Math.max(0, scroller.scrollTop + (frameRect.top - scrollerTop) + data.y - BELOW_CRUMBS), behavior: 'smooth' });
        } else {
          window.scrollTo({ top: Math.max(0, window.scrollY + frameRect.top + data.y - BELOW_CRUMBS), behavior: 'smooth' });
        }
      }
    };

    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href]');
      if (!a) return;
      const raw = a.getAttribute('href') ?? '';
      const hashIdx = raw.indexOf('#');
      if (hashIdx < 0) return;
      const path = raw.slice(0, hashIdx);
      const hash = raw.slice(hashIdx);
      if ((path === '' || path === window.location.pathname) && /^#p\d+$/.test(hash)) {
        e.preventDefault();
        e.stopPropagation();
        window.history.replaceState(null, '', hash);
        gotoHash(hash);
      }
    };
    const onHash = () => gotoHash(window.location.hash);

    const observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    window.addEventListener('message', onMessage);
    window.addEventListener('hashchange', onHash);
    document.addEventListener('click', onClick, true);
    return () => {
      observer.disconnect();
      window.removeEventListener('message', onMessage);
      window.removeEventListener('hashchange', onHash);
      document.removeEventListener('click', onClick, true);
    };
  }, [src]);

  const present = async () => {
    await box.current?.requestFullscreen().catch(() => undefined);
    frame.current?.focus();
  };

  return (
    <div className={styles.wrap}>
      <div ref={box} className={styles.box} style={{ '--paper-height': height } as CSSProperties}>
        <iframe key={src} ref={frame} className={styles.frame} src={src} title={title} sandbox={PAPER_SANDBOX_TOKENS} allow="fullscreen" />
      </div>
      <div className={styles.bar}>
        <Button kind="small" type="button" onClick={present}>Full screen</Button>
        <a className={styles.open} href={src} target="_blank" rel="noopener noreferrer">Open in a new tab</a>
      </div>
    </div>
  );
}
