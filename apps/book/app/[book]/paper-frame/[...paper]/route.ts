// An HTML paper's bytes, stamped with its ¶ numbers, gap marks and theme bridge, and served in a strict self-contained
// sandbox (no access to the book's origin, no modals, no network). The address pins `v` (the paper's `at`), so the
// words inside the frame are always the exact version the page's Approve bar names.
import { cookies } from 'next/headers';
import { endOfDay } from '../../../../lib/book/days';
import { PAPER_FRAME_CSP } from '../../../../lib/book/file-types';
import { stampHtmlPaper } from '../../../../lib/book/html-paper-stamp';
import { paperCoverage } from '../../../../lib/book/paragraphs';
import { isStudy } from '../../../../lib/book/study';
import { type BookRecord, type Paper, ids, paperFormat, paperOwner } from '../../../../lib/book/types';
import { loadBook } from '../../../../lib/load';
import { readHistory } from '../../../../lib/store/records';
import { THEME_COOKIE, themeOf } from '../../../../lib/theme';

export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: { params: Promise<{ book: string; paper: string[] }> }) {
  const { book, paper: segments } = await params;
  if (!segments?.length) return new Response('Not found', { status: 404 });
  const paperId = `paper:${segments.join('/')}`;
  const v = new URL(request.url).searchParams.get('v');
  const { now, asOf } = await loadBook(book);
  if (asOf && v && v > endOfDay(asOf)) return new Response('Not found', { status: 404 });
  const latest = now.get(paperId);
  const found: BookRecord | undefined = !v
    ? latest
    : latest?.at === v
      ? latest
      : (await readHistory(book, paperId)).find((r) => r.at === v);
  if (found?.kind !== 'paper') return new Response('Not found', { status: 404 });
  const body = found.body as Paper;
  if (body.for !== 'editor' || paperFormat(body) !== 'html') return new Response('Not found', { status: 404 });
  if (isStudy(now) || !now.has(paperOwner(body))) return new Response('Not found', { status: 404 });

  const agents = body.work && latest?.at === found.at ? now.get(ids.paper(body.work, body.kind, 'agents')) : undefined;
  const gaps = agents && agents.body.against === found.at
    ? new Set(paperCoverage(body, String(agents.body.text)).gaps)
    : new Set<number>();
  const theme = themeOf((await cookies()).get(THEME_COOKIE)?.value);
  const html = stampHtmlPaper(String(body.text), { gaps, theme });

  return new Response(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Cross-Origin-Resource-Policy': 'same-origin',
      'Content-Security-Policy': PAPER_FRAME_CSP,
    },
  });
}
