// Reading text from Markdown an agent wrote (lib/book/markdown.ts keeps its links honest and colours its code), or
// HTML the book rendered from it (a numbered paper, an agents' paper with its citations, a written document). The
// writing inside is set by the one house style for writing (app/styles/writing.css), under the class "writing".
import { renderMarkdown } from '../../../lib/book/markdown';
import styles from './prose.module.css';

export function Prose({ text, html, dropTitle = false, numbered = false }: { text?: string; html?: string; dropTitle?: boolean; numbered?: boolean }) {
  const body = html ?? renderMarkdown(text ?? '', dropTitle);
  return <div className={`writing ${styles.prose} ${numbered ? styles.numbered : ''}`} dangerouslySetInnerHTML={{ __html: body }} />;
}
