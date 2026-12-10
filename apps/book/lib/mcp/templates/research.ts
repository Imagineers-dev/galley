// A research document (book_write, filed in Research): a question, the answer first, and the evidence behind it, so
// whoever reads it later sees why the product went the way it did.
import type { Template } from './index';

export const RESEARCH: Template = {
  name: 'Research',
  writeWith: 'book_write with format "html", a folder, tags, informs (the features it led to) and an icon',
  guidance: `Research is read long after it is written, by someone deciding what to build. Answer first, then show
the evidence, then say what it means.

1. Give it a title that states the finding ("Rivals charge per seat, not per book"), not the topic ("Pricing").
2. Open with a lede: the question and the answer in two sentences.
3. Put the numbers that matter in stats.
4. List what you found, one finding per item, each with the evidence that backs it.
5. Show comparisons in a table: one row per thing compared, one column per quality, same units in a column.
6. Quote people in a blockquote, with who said it and when.
7. Say what it means for the product: what to do, what to avoid, what is still unknown.
8. Say how you found out: the method, the sources with links, and the dates.
9. Close with a note on how sure you are and what would change your mind.

A document is shown in the book's own page: its <style>, <script> and inline SVG are dropped, and only the house
classes are kept. Draw a diagram as its own file (book_guide topic "diagrams") and link it. In Markdown, use fenced
code with its language and plain Markdown tables; both are set the same way.`,
  html: `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>Rivals charge per seat, not per book</title>
<body>

<p class="lede">How do the tools people compare us with charge for their plans? All four charge per person who signs
in; none charges per project. A price per book would be new, and easier to explain.</p>

<div class="stats">
  <div class="stat"><b>4 of 4</b>charge per seat</div>
  <div class="stat"><b>$8–$20</b>per seat each month</div>
  <div class="stat"><b>0</b>charge per project</div>
</div>

<h2>What we found</h2>
<ul>
  <li><b>Every rival charges per seat.</b> Each pricing page lists a monthly price for each person who signs in.</li>
  <li><b>Free plans stop at three people.</b> Three of the four end the free plan at the fourth seat.</li>
  <li><b>People dislike paying for readers.</b> Five of the eight people we spoke to named paying for someone who
  only reads as the thing they would change.</li>
</ul>

<h2>The evidence</h2>
<div class="table">
<table>
  <caption>Prices on each rival's pricing page, 2 December 2026</caption>
  <thead><tr><th>Tool</th><th>Charges by</th><th>Lowest paid plan</th><th>Free plan</th></tr></thead>
  <tbody>
    <tr><td>Tool A</td><td>Seat</td><td>$8 a month</td><td>Up to 3 people</td></tr>
    <tr><td>Tool B</td><td>Seat</td><td>$10 a month</td><td>Up to 3 people</td></tr>
    <tr><td>Tool C</td><td>Seat</td><td>$12 a month</td><td>None</td></tr>
    <tr><td>Tool D</td><td>Seat</td><td>$20 a month</td><td>Up to 3 people</td></tr>
  </tbody>
</table>
</div>

<blockquote>
  <p>"I pay for my clients to look at the board. They never touch it."</p>
  <p>— A studio owner, interviewed 28 November 2026</p>
</blockquote>

<h2>What it means for us</h2>
<ul>
  <li>Charge per book and let anyone read it free: the one thing people asked for.</li>
  <li>Keep a free plan, so trying Galley stays as easy as trying a rival.</li>
</ul>

<h2>How we found out</h2>
<p>We read each rival's public pricing page on 2 December 2026 and spoke to eight people who use one of them, for
thirty minutes each.</p>

<div class="note">
  <b>How sure we are</b>
  <p>Sure about the prices; less sure about what people want, from eight conversations. A survey of fifty would settle
  it.</p>
</div>

</body>
</html>`,
};
