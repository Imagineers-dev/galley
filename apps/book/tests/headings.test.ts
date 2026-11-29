// The contents of a written document: its h2 and h3, each given an id a link can jump to.
import { describe, expect, it } from 'vitest';
import { withHeadingIds } from '../lib/book/headings';

describe('a document’s contents', () => {
  it('names each section once, keeps an id the writer gave, and reads the words as plain text', () => {
    const { html, headings } = withHeadingIds('<h2>1. Simulated worlds</h2><p>x</p><h3 id="mine">Why &amp; how</h3><h2>1. Simulated worlds</h2><h2><em></em></h2>');
    expect(headings).toEqual([
      { id: '1-simulated-worlds', text: '1. Simulated worlds', level: 2 },
      { id: 'mine', text: 'Why & how', level: 3 },
      { id: '1-simulated-worlds-2', text: '1. Simulated worlds', level: 2 },
    ]);
    expect(html).toContain('<h2 id="1-simulated-worlds">1. Simulated worlds</h2>');
    expect(html).toContain('<h3 id="mine">Why &amp; how</h3>');
    expect(html).toContain('<h2><em></em></h2>');
  });
});
