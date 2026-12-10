// The Why of a feature or a piece of work (book_write_paper kind intent): the problem, the outcome wanted, who it
// touches and what is still open, so the editor can say "yes, this is worth doing" in two minutes.
import type { Template } from './index';

export const INTENT: Template = {
  name: 'Why',
  writeWith: 'book_write_paper with kind "intent" and format "html"',
  guidance: `The editor reads a Why to decide whether the problem is real and worth solving. Give them the problem,
not the solution.

1. Open with a lede: the problem and the outcome wanted, in two sentences a stranger would understand.
2. Show the problem today with evidence: what a person tries to do, what happens instead, how often, what it costs.
   Put any numbers in stats.
3. Set Today beside Wanted in a compare, so the change is seen at a glance.
4. Name who it touches, in a table: each kind of person and what changes for them.
5. Say what success looks like as outcomes someone could observe, never as tasks.
6. Say what this is not, so the next papers do not grow.
7. End with an ask for every question only the editor can settle, with your recommendation.

Leave out: files, tables, components and any design of the screen. Those belong in What you'll get and How it
gets built.`,
  html: `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>People lose their place when they come back to a long paper</title>
<body>

<p class="lede">When the editor leaves a long paper and comes back, it opens at the top, so they scroll to find where
they were. Wanted: the book remembers where each reader stopped and takes them back there.</p>

<h2>The problem today</h2>
<p>A paper over two screens long is read in more than one sitting. Each time the editor returns, the paper opens at its
title, and they hunt for the paragraph they last read.</p>
<div class="stats">
  <div class="stat"><b>3 of 5</b>papers this month ran past two screens</div>
  <div class="stat"><b>~40 s</b>spent finding the place again, each return</div>
</div>

<h2>Today and wanted</h2>
<div class="compare">
  <div class="before">
    <h3>Today</h3>
    <p>Every paper opens at the top, whatever was read before.</p>
  </div>
  <div class="after">
    <h3>Wanted</h3>
    <p>A paper opens where this reader stopped, with a quiet way back to the top.</p>
  </div>
</div>

<h2>Who it touches</h2>
<div class="table">
<table>
  <thead><tr><th>Who</th><th>What changes for them</th></tr></thead>
  <tbody>
    <tr><td>The editor</td><td>Comes back to the paragraph they last read.</td></tr>
    <tr><td>Agents</td><td>Nothing: links to a numbered line still land on that line.</td></tr>
  </tbody>
</table>
</div>

<h2>What success looks like</h2>
<ul>
  <li>The editor never scrolls to find their place in a paper they have started.</li>
  <li>A link to a numbered line always wins over the remembered place.</li>
</ul>

<h2>Not in this</h2>
<ul>
  <li>Remembering a place across devices.</li>
</ul>

<div class="ask">
  <b>For you to settle</b>
  <ul>
    <li>Should a paper that changed since the last visit still open at the old place? I recommend it opens at the first
    changed line instead.</li>
  </ul>
</div>

</body>
</html>`,
};
