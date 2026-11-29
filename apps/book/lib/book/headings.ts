// The sections of a written document, for its contents: each h2 and h3 of the HTML the book draws, given an id when it
// has none, so a link can jump to it. Pure: HTML in, the same HTML with ids and the list of headings out.
import { slugify } from './types';

export type Heading = { id: string; text: string; level: 2 | 3 };

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", apos: "'", nbsp: ' ' };
/** A heading's words as plain text: tags dropped, the common entities read back. */
const plain = (html: string) =>
  html.replace(/<[^>]*>/g, '').replace(/&(amp|lt|gt|quot|#39|apos|nbsp);/g, (_m, e: string) => ENTITIES[e]).replace(/\s+/g, ' ').trim();

export function withHeadingIds(html: string): { html: string; headings: Heading[] } {
  const headings: Heading[] = [];
  const taken = new Set<string>();
  const out = html.replace(/<h([23])((?:\s[^>]*)?)>([\s\S]*?)<\/h\1>/gi, (whole, level: string, attrs: string, inner: string) => {
    const text = plain(inner);
    if (!text) return whole;
    const given = /\sid="([^"]+)"/.exec(attrs)?.[1];
    let id = given ?? (slugify(text) || 'section');
    if (!given) for (let n = 2; taken.has(id); n += 1) id = `${slugify(text) || 'section'}-${n}`;
    taken.add(id);
    headings.push({ id, text, level: Number(level) as 2 | 3 });
    return given ? whole : `<h${level}${attrs} id="${id}">${inner}</h${level}>`;
  });
  return { html: out, headings };
}
