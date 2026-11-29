'use client';
// Slides, diagrams and HTML pages, shown in a frame of their own: the file runs sandboxed in an origin of its own (no
// access to the book or the editor's sign-in). A deck sits at 16:9, a diagram at the shape it was drawn in, a page in
// a tall reading frame; Present (or Full screen) fills the screen with it, so the team can be walked through it.
import { type CSSProperties, useRef } from 'react';
import { SANDBOX_TOKENS } from '../../../lib/book/file-types';
import styles from './slide-frame.module.css';

export type FrameShape = 'slides' | 'diagram' | 'page';
const SHAPE: Record<FrameShape, string> = { slides: styles.deck, diagram: styles.diagram, page: styles.page };

/** `aspect` is a diagram's width over height; the deck and the page keep their own shapes. */
export function SlideFrame({ src, title, shape, aspect }: { src: string; title: string; shape: FrameShape; aspect?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const present = async () => {
    await box.current?.requestFullscreen().catch(() => undefined);
    frame.current?.focus();
  };
  return (
    <div className={styles.wrap}>
      <div ref={box} className={SHAPE[shape]} style={{ '--aspect': aspect ?? 1 } as CSSProperties}>
        <iframe ref={frame} className={styles.frame} src={src} title={title} sandbox={SANDBOX_TOKENS} allow="fullscreen" />
      </div>
      <div className={styles.bar}>
        <button type="button" className={styles.present} onClick={present}>{shape === 'slides' ? 'Present' : 'Full screen'}</button>
        <a className={styles.open} href={src} target="_blank" rel="noopener">Open in a new tab</a>
      </div>
    </div>
  );
}
