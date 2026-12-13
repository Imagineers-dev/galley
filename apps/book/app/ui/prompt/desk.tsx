// A prompt's page: the desk to write it at (desk-editor.tsx), and under it, for a prompt already in the book, when
// it was written and the way to take it out. This part reads the book and hands the desk what it shows; anyone but
// the editor, and the editor reading an earlier day, gets the same page with the words held still.
import { type Asset, PROMPTS, folderPath } from '../../../lib/book/asset-types';
import { documentsIn } from '../../../lib/book/assets';
import { dayFull } from '../../../lib/book/format';
import { PROMPT_STARTS } from '../../../lib/book/prompt-starts';
import type { Current, Latest } from '../../../lib/book/views';
import { href } from '../../../lib/routes';
import { readRange } from '../../../lib/store/files';
import form from '../asset/attach-form.module.css';
import { Disclosure } from '../asset/disclosure';
import { Button } from '../parts/button';
import { Problem } from '../parts/notice';
import { ReaderOnly } from '../parts/sheet';
import { Meta } from '../parts/text';
import styles from './desk.module.css';
import { DeskEditor } from './desk-editor';

export async function Desk({ book, now, record, folder = '', editor, refused }: {
  book: string; now: Current; record?: Latest; folder?: string; editor: boolean; refused?: string;
}) {
  const doc = record?.body as Asset | undefined;
  const text = doc ? (await readRange(book, doc.file.hash, doc.file.size))?.toString('utf8') ?? '' : '';
  const space = doc ? doc.folder ?? '' : folderPath(folder);
  const prompts = documentsIn(now, PROMPTS);
  const spaces = [...new Set(prompts.map((p) => p.body.folder ?? '').filter(Boolean))].sort();
  // A new prompt may start from a step of the chain this problem space has not written yet.
  const written = new Set(prompts.filter((p) => (p.body.folder ?? '') === space).map((p) => p.body.title));
  return (
    <>
      <ReaderOnly as="h1">{doc ? doc.title : 'Write a prompt'}</ReaderOnly>
      {/* Drawn afresh for another prompt only: its own saves never redraw it, so the cursor stays where it is. */}
      <DeskEditor key={record?.id ?? 'new'} book={book} saveTo={href.write(book)} id={record?.id} at={record?.at} editable={editor}
        words={{ folder: space, title: doc?.title ?? '', text }} spaces={spaces} starts={PROMPT_STARTS.filter((s) => !written.has(s.title))} />
      {record && (
        <div className={styles.under}>
          <Meta>First written {dayFull(record.firstAt.slice(0, 10))}. Agents read the version saved in the book.</Meta>
          {editor && (
            <Disclosure label="Take it out of the book" open={Boolean(refused)}>
              <form className={form.form} action={href.write(book)} method="post">
                <input type="hidden" name="here" value={href.asset(book, record.id)} />
                <input type="hidden" name="document" value={record.id} />
                <label className={form.label}>Why, in one line <input className={form.field} name="withdraw" required maxLength={300} /></label>
                {refused && <Problem>{refused}</Problem>}
                <div className={form.actions}><Button kind="small">Take it out</Button></div>
              </form>
            </Disclosure>
          )}
        </div>
      )}
    </>
  );
}
