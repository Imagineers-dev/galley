// Downloads the whole active book as a portable, agent-friendly ZIP archive (with AGENTS.md, INDEX.md, book.json,
// Markdown summaries alongside raw HTML papers, and all attached files). Editor-only, respects as-of day.
import { loadBook } from '../../../lib/load';
import { href, isBookName } from '../../../lib/routes';
import { exportBookZip } from '../../../lib/server/export';
import { isEditor } from '../../../lib/server/session';

export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: { params: Promise<{ book: string }> }) {
  const { book } = await params;
  if (!isBookName(book)) return new Response('Not found', { status: 404 });
  const site = request.headers.get('sec-fetch-site');
  if (site === 'cross-site') return new Response('Another site cannot export the book.', { status: 403 });
  if (!(await isEditor())) return new Response(null, { status: 303, headers: { Location: href.signIn(href.book(book)) } });

  const { now, asOf } = await loadBook(book);
  const result = await exportBookZip(book, { now, asOf });
  if (!result) return new Response('Not found', { status: 404 });

  return new Response(new Uint8Array(result.bytes), {
    status: 200,
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="${result.filename}"`,
      'Content-Length': String(result.bytes.length),
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
