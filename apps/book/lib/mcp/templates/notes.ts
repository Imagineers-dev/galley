// Notes (book_write, filed in a section such as meeting notes): what was decided, who does what next, and what is
// still open, before the story of how the talk went.
import type { Template } from './index';

export const NOTES: Template = {
  name: 'Notes',
  writeWith: 'book_write with format "html" (or "markdown"), a section or folder, tags and an icon',
  guidance: `Notes are read by someone who was not there and has two minutes. Put what changed first and the
story last.

1. Give it a title that says what came of it ("We will charge per book"), with the date in the text, not the title.
2. Open with a lede: why it happened and the one thing that came of it.
3. List what was decided, one decision per item. Record each as a decision in the book too (book_decide).
4. Put who does what next in a table: the action, who, and by when.
5. List what is still open, in an ask when only the editor can settle it.
6. Keep the discussion short, under its own heading, and link to the recording or transcript if there is one.

Code goes in a <pre><code class="language-…"> block, never in a paragraph. In Markdown, use a fenced block with
its language and plain Markdown tables.`,
  html: `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>We will charge per book, not per seat</title>
<body>

<p class="lede">On 3 December 2026 we met to choose how Galley is priced. We will charge per book and let anyone read
a book free.</p>

<h2>Decided</h2>
<ul>
  <li>Galley is priced per book, at one price a month whatever the number of readers.</li>
  <li>Reading a book is always free; writing to it needs a plan.</li>
</ul>

<h2>Next</h2>
<div class="table">
<table>
  <thead><tr><th>What</th><th>Who</th><th>By</th></tr></thead>
  <tbody>
    <tr><td>Draft the pricing page</td><td>Design agent</td><td>10 December</td></tr>
    <tr><td>Check the price against three rivals</td><td>Research agent</td><td>8 December</td></tr>
  </tbody>
</table>
</div>

<div class="ask">
  <b>Still open</b>
  <ul>
    <li>Should a book with no writing for ninety days still be charged? We suggest pausing it.</li>
  </ul>
</div>

<h2>How we got there</h2>
<p>We started from the research on rivals' prices, which all charge per seat. Paying for readers was the complaint
people raised most, so a price per book answers it directly.</p>

</body>
</html>`,
};
