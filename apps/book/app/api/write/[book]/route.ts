// The editor writes from the website: a document (a new one in a section or on a feature, or a new version of one),
// or a prompt at its desk, which they may also take out of the book. A plain form posts here and is sent on to the
// page; the desk saves in the background as the editor writes, asks for JSON, and is told the version it saved.
// Only the editor, from this site, today; every redirect stays on this site. With sign-in off
// (lib/server/session.ts), whoever opens the book on this machine is the editor.
import { MAX_WRITTEN_BYTES, Moved, writeDocument } from '../../../../lib/attach';
import { PROMPTS } from '../../../../lib/book/asset-types';
import { withdrawPrompt, writePrompt } from '../../../../lib/prompts';
import { safeBack } from '../../../../lib/book/links';
import { asOf } from '../../../../lib/load';
import { href, isBookName } from '../../../../lib/routes';
import { reasonsOf } from '../../../../lib/server/errors';
import { isEditor } from '../../../../lib/server/session';

export const dynamic = 'force-dynamic';

const text = (form: FormData, name: string) => String(form.get(name) ?? '').trim();
/** After a form post, the browser is sent on with a GET (303), to a path on the host it used. */
const go = (to: string) => new Response(null, { status: 303, headers: { Location: to } });
const back = (to: string, reason: string) => `${to}${to.includes('?') ? '&' : '?'}${new URLSearchParams({ write: reason })}`;

export async function POST(request: Request, { params }: { params: Promise<{ book: string }> }) {
  const { book } = await params;
  if (!isBookName(book)) return new Response('Not found', { status: 404 });
  const site = request.headers.get('sec-fetch-site');
  const origin = request.headers.get('origin');
  if ((site && site !== 'same-origin') || (origin && origin !== new URL(request.url).origin && origin !== `http://${request.headers.get('host')}`)) {
    return new Response('Another site cannot write in the book.', { status: 403 });
  }
  const desk = request.headers.get('accept') === 'application/json';
  const told = (why: string, status: number) => Response.json({ refused: [why] }, { status });
  if (!(await isEditor())) return desk ? told('Sign in again to save.', 401) : go(href.signIn(href.book(book)));
  if (Number(request.headers.get('content-length') ?? 0) > MAX_WRITTEN_BYTES * 2) return desk ? told('That is too long to keep.', 413) : go(href.book(book));
  const form = await request.formData();
  const here = safeBack(text(form, 'here'), href.book(book));
  if (await asOf()) return desk ? told('You are reading an earlier day; nothing is written into the past.', 409) : go(here);
  const document = text(form, 'document') || undefined;
  const tags = text(form, 'tags').split(',').map((t) => t.trim()).filter(Boolean);
  try {
    if (form.has('withdraw')) {
      await withdrawPrompt(book, document ?? '', text(form, 'withdraw'));
      return go(href.section(book, PROMPTS));
    }
    const record = form.has('prompt')
      ? await writePrompt(book, { asset: document, base: text(form, 'base') || undefined, title: text(form, 'title'), folder: text(form, 'folder'), text: String(form.get('text') ?? '') })
      : await writeDocument(book, 'editor', {
        asset: document,
        title: text(form, 'title') || undefined,
        format: text(form, 'format') === 'html' ? 'html' : 'markdown',
        text: String(form.get('text') ?? ''),
        place: text(form, 'feature') ? { feature: text(form, 'feature') }
          : form.has('section') && !document ? { section: text(form, 'section'), folder: text(form, 'folder'), tags } : undefined,
      });
    return desk ? Response.json({ id: record.id, at: record.at, to: href.asset(book, record.id) }) : go(href.asset(book, record.id));
  } catch (error) {
    if (desk) return Response.json({ refused: reasonsOf(error), moved: error instanceof Moved }, { status: 422 });
    return go(back(here, reasonsOf(error).join(' ')));
  }
}
