// A document written in the book, read as a page of it: its text in the book's reading type (HTML made safe by
// lib/book/html.ts, Markdown by lib/book/markdown.ts) at the reading measure, and beside it, kept in view as you read,
// its contents, the features it led to, its tags and who wrote it when. For the editor, the same document to edit
// under the text. No file card, no frame: it is writing, not an attachment.
import type { Asset } from '../../../lib/book/asset-types';
import { attachedBy } from '../../../lib/book/asset-types';
import { dayFull } from '../../../lib/book/format';
import { withHeadingIds } from '../../../lib/book/headings';
import { readableHtml, withoutTitle } from '../../../lib/book/html';
import { renderMarkdown } from '../../../lib/book/markdown';
import { type Current, type Latest, titleOf } from '../../../lib/book/views';
import { href } from '../../../lib/routes';
import { readRange } from '../../../lib/store/files';
import { Prose } from '../parts/prose';
import { Label } from '../parts/section';
import { Split } from '../parts/sheet';
import { Meta, TextLink } from '../parts/text';
import { AssetTags } from './asset-tags';
import { Disclosure } from './disclosure';
import styles from './written-page.module.css';
import { WriteForm } from './write-form';

export async function WrittenPage({ book, now, record, section, editor, refused }: {
  book: string; now: Current; record: Latest; section?: string; editor: boolean; refused?: string;
}) {
  const doc = record.body as Asset;
  const text = (await readRange(book, doc.file.hash, doc.file.size))?.toString('utf8') ?? '';
  const format = doc.file.type === 'text/html' ? 'html' : 'markdown';
  const { html, headings } = withHeadingIds(format === 'html' ? withoutTitle(readableHtml(text), doc.title) : renderMarkdown(text, true));
  const changed = record.at !== record.firstAt ? `, changed ${dayFull(record.at.slice(0, 10))}` : '';
  const side = (
    <>
      {headings.length > 1 && (
        <nav aria-label="On this page">
          <Label>On this page</Label>
          <ol className={styles.contents}>
            {headings.map((h) => <li key={h.id} className={h.level === 3 ? styles.sub : undefined}><a className={styles.entry} href={`#${h.id}`}>{h.text}</a></li>)}
          </ol>
        </nav>
      )}
      {doc.informs?.length ? (
        <div>
          <Label>It led to</Label>
          {doc.informs.map((f) => <p key={f} className={styles.led}><TextLink href={href.feature(book, f)}>{titleOf(now, f)}</TextLink></p>)}
        </div>
      ) : null}
      <AssetTags book={book} section={section} tags={doc.tags} />
      <Meta>Written {dayFull(record.firstAt.slice(0, 10))}{changed} by {attachedBy(record.by)}</Meta>
    </>
  );
  const main = (
    <>
      <div className={styles.reading}><Prose html={html} /></div>
      {editor && (
        <Disclosure label="Edit this document" open={Boolean(refused)}>
          <WriteForm book={book} here={href.asset(book, record.id)} document={record.id} format={format} text={text} refused={refused} />
        </Disclosure>
      )}
    </>
  );
  return <Split main={main} side={side} sideLabel="About this document" />;
}
