// The desk for a new prompt: an empty page to write on, in a problem space and from a starting point when the
// address names them. Only the editor writes, and only today; anyone else is sent to the prompts already written.
import { redirect } from 'next/navigation';
import { PROMPTS } from '../../../lib/book/asset-types';
import { sectionNamed } from '../../../lib/book/sections';
import { loadBook } from '../../../lib/load';
import { href } from '../../../lib/routes';
import { isEditor } from '../../../lib/server/session';
import { Frame } from '../../ui/frame';
import { Sheet } from '../../ui/parts/sheet';
import { Desk } from '../../ui/prompt/desk';

export const dynamic = 'force-dynamic';

export default async function NewPromptPage({ params, searchParams }: {
  params: Promise<{ book: string }>; searchParams: Promise<{ folder?: string; from?: string; write?: string }>;
}) {
  const { book } = await params;
  const query = await searchParams;
  const { now, asOf } = await loadBook(book);
  if (asOf) redirect(href.section(book, PROMPTS));
  if (!(await isEditor())) redirect(href.signIn(href.newPrompt(book, { folder: query.folder, from: query.from })));
  return (
    <Frame book={book} now={now} trail={[{ label: sectionNamed(now, PROMPTS)?.title ?? 'Prompts', to: href.section(book, PROMPTS) }, { label: 'A new prompt' }]}>
      <Sheet><Desk book={book} now={now} folder={query.folder} from={query.from} editor refused={query.write} /></Sheet>
    </Frame>
  );
}
