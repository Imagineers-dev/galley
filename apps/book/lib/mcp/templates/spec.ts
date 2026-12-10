// The What you'll get of a feature or a piece of work (book_write_paper kind spec): the screen or flow drawn, then
// every behaviour the editor is approving as a line they can cite, test and hold the work to.
import type { Template } from './index';

export const SPEC: Template = {
  name: "What you'll get",
  writeWith: 'book_write_paper with kind "spec" and format "html"',
  guidance: `The editor approves a What you'll get line by line, and every test is held to those lines. Show the thing,
then state it exactly.

1. Open with a lede: what the editor will be able to do, in one or two sentences.
2. Draw the screen in a figure with the class "screen": a real mockup in HTML (or SVG), with real sample words, not
   grey boxes. Draw each state that matters (empty, loading, error, full) side by side in a cards grid of figures.
3. List how it behaves, one line per behaviour, as "When <someone does something>, <what happens>". Each line is
   a <li> or <p>, so it is numbered and a test can prove it.
4. List what it promises: what must always stay true for the people who use it.
5. List the edge cases and what happens in each, as lines (not a table: table cells are not numbered).
6. Say what is not in it.
7. End with an ask for anything still open.

A table is for reference the editor reads but does not approve line by line (labels, limits, a comparison).
Anything they approve goes in a <p> or <li> outside every <figure>. Leave out how it is built.`,
  html: `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>A paper opens where you stopped reading</title>
<style>
  /* Your own rules for the mockup: anything you write here wins over the house style. */
  .mock { display: grid; gap: 10px; font-size: 14px; }
  .mock .bar { display: flex; justify-content: space-between; color: var(--ink-3); }
  .mock .lit { padding: 8px 12px; border-radius: 8px; background: var(--selected); }
  .mock .pill { padding: 2px 10px; border: 1px solid var(--line-strong); border-radius: 999px; }
</style>
<body>

<p class="lede">When you come back to a paper you started, it opens at the paragraph you last read, lit for a moment,
with a quiet way back to the top.</p>

<h2>The screen</h2>
<figure class="screen">
  <div class="mock">
    <div class="bar"><span>Why · Reading progress</span><span class="pill">Back to top</span></div>
    <div>¶6 The editor reads a paper over more than one sitting…</div>
    <div class="lit">¶7 Each time they return, the paper opens at its title…</div>
    <div>¶8 A link to a numbered line always wins…</div>
  </div>
  <figcaption>Coming back: the last paragraph read is lit, and "Back to top" sits in the paper's bar.</figcaption>
</figure>

<h2>How it behaves</h2>
<ul>
  <li>When you open a paper you have read part of, it scrolls to the last paragraph you read and lights it for two
  seconds.</li>
  <li>When you open a link to a numbered line (¶7), the paper goes to that line, whatever you read before.</li>
  <li>When you choose "Back to top", the paper scrolls to its title and forgets your place.</li>
  <li>When the paper changed since you last read it, it opens at the first changed paragraph instead.</li>
</ul>

<h2>What it promises</h2>
<ul>
  <li>Your place is only ever yours: no other reader's place moves your paper.</li>
</ul>

<h2>Edge cases</h2>
<ul>
  <li><b>The paragraph you stopped at was removed:</b> the paper opens at the paragraph before it.</li>
  <li><b>You read it to the end:</b> it opens at the top next time.</li>
</ul>

<h2>Limits</h2>
<div class="table">
<table>
  <thead><tr><th>What</th><th>Limit</th></tr></thead>
  <tbody>
    <tr><td>Places kept per reader</td><td>The last 200 papers</td></tr>
    <tr><td>How long a place is kept</td><td>90 days</td></tr>
  </tbody>
</table>
</div>

<h2>Not in this</h2>
<ul>
  <li>Places shared between devices.</li>
</ul>

</body>
</html>`,
};
