// The desk: where the editor sits and writes a prompt. The problem space it belongs to, its title and its words, set
// like a page of the book with nothing around them; beside them, where the words stand, saving and copying, and for a
// new prompt the steps it may start from. Anyone else, and the editor reading an earlier day, sees the same page
// with the words held still. A plain form posted to the book's write route, so it saves without script.
import { type Asset, PROMPTS, folderPath } from '../../../lib/book/asset-types';
import { documentsIn } from '../../../lib/book/assets';
import { dayFull, dayTime } from '../../../lib/book/format';
import { PROMPT_STARTS, promptStart } from '../../../lib/book/prompt-starts';
import { draftKey, promptAddress } from '../../../lib/book/prompts';
import type { Current, Latest } from '../../../lib/book/views';
import { href } from '../../../lib/routes';
import { readRange } from '../../../lib/store/files';
import form from '../asset/attach-form.module.css';
import { Disclosure } from '../asset/disclosure';
import { Button } from '../parts/button';
import { Problem } from '../parts/notice';
import { Label } from '../parts/section';
import { ReaderOnly, Split } from '../parts/sheet';
import { Meta } from '../parts/text';
import styles from './desk.module.css';
import { DeskTools } from './desk-tools';

const FORM = 'prompt-desk';
const TEXT = 'prompt-text';
const SPACES = 'prompt-spaces';

export async function Desk({ book, now, record, folder = '', from, editor, refused, saved = false }: {
  book: string; now: Current; record?: Latest; folder?: string; from?: string; editor: boolean; refused?: string; saved?: boolean;
}) {
  const doc = record?.body as Asset | undefined;
  const start = record ? undefined : promptStart(from);
  const words = doc ? (await readRange(book, doc.file.hash, doc.file.size))?.toString('utf8') ?? '' : start?.text ?? '';
  const space = doc ? doc.folder ?? '' : folderPath(folder);
  const title = doc?.title ?? start?.title ?? '';
  const prompts = documentsIn(now, PROMPTS);
  const spaces = [...new Set(prompts.map((p) => p.body.folder ?? '').filter(Boolean))].sort();
  // A new prompt may start from a step of the chain this problem space has not written yet.
  const written = new Set(prompts.filter((p) => (p.body.folder ?? '') === space).map((p) => p.body.title));
  const starts = record ? [] : PROMPT_STARTS.filter((s) => !written.has(s.title));
  const here = record ? href.asset(book, record.id) : href.newPrompt(book, { folder: space || undefined, from: start?.slug });

  const fields = (
    <>
      <label><ReaderOnly>Problem space</ReaderOnly>
        <input className={styles.space} name="folder" list={SPACES} defaultValue={space} readOnly={!editor} placeholder="Problem space" autoComplete="off" />
      </label>
      <datalist id={SPACES}>{spaces.map((s) => <option key={s} value={s} />)}</datalist>
      <label><ReaderOnly>Title</ReaderOnly>
        <input className={styles.title} name="title" defaultValue={title} readOnly={!editor} placeholder="Name this prompt" maxLength={200} autoComplete="off" />
      </label>
      <label><ReaderOnly>The prompt</ReaderOnly>
        <textarea id={TEXT} className={styles.text} name="text" defaultValue={words} readOnly={!editor} placeholder="Write the prompt" rows={16} required />
      </label>
    </>
  );
  const main = editor ? (
    // Drawn afresh for each version in the book: words typed over an older one are never sent as if written over
    // the new one. They stay kept in the browser, and the tools ask what to do with them.
    <form key={record?.at} id={FORM} className={styles.desk} action={href.write(book)} method="post">
      <input type="hidden" name="here" value={here} />
      <input type="hidden" name="prompt" value="1" />
      {record && <input type="hidden" name="document" value={record.id} />}
      {record && <input type="hidden" name="base" value={record.at} />}
      {refused && <Problem>{refused}</Problem>}
      {fields}
    </form>
  ) : <div className={styles.desk}>{fields}</div>;
  const side = (
    <>
      <DeskTools key={record?.at} form={FORM} text={TEXT} draft={draftKey(book, record?.id ?? `new:${start?.slug ?? ''}`)} base={record?.at ?? null}
        savedAt={record ? dayTime(record.at) : undefined} address={record && doc ? promptAddress(book, record.id, doc.title) : undefined} editor={editor} saved={saved} />
      {editor && starts.length > 0 && (
        <nav aria-label="Start from">
          <Label>Start from</Label>
          <ul className={styles.starts}>
            {starts.map((s) => (
              <li key={s.slug}><a className={styles.start} href={href.newPrompt(book, { folder: space || undefined, from: s.slug })}>{s.title}<span className={styles.startAbout}>{s.about}</span></a></li>
            ))}
          </ul>
        </nav>
      )}
      {record && <Meta>First written {dayFull(record.firstAt.slice(0, 10))}. Agents read the version saved in the book.</Meta>}
      {record && editor && (
        <Disclosure label="Take it out of the book">
          <form className={form.form} action={href.write(book)} method="post">
            <input type="hidden" name="here" value={here} />
            <input type="hidden" name="document" value={record.id} />
            <label className={form.label}>Why, in one line <input className={form.field} name="withdraw" required maxLength={300} /></label>
            <div className={form.actions}><Button kind="small">Take it out</Button></div>
          </form>
        </Disclosure>
      )}
    </>
  );
  return (
    <>
      <ReaderOnly as="h1">{doc ? doc.title : 'Write a prompt'}</ReaderOnly>
      <Split main={main} side={side} sideLabel="Saving and copying" />
    </>
  );
}
