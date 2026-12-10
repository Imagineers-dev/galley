// The How it gets built of a feature or a piece of work (book_write_paper kind plan): the shape of the change drawn,
// what changes where, and the slices in order, each with what the editor can try after it.
import type { Template } from './index';

export const PLAN: Template = {
  name: 'How it gets built',
  writeWith: 'book_write_paper with kind "plan" and format "html"',
  guidance: `The editor approves a How it gets built to agree the order of work and what they can try after each part.
After approval its slices become the parts you declare with book_parts.

1. Open with a lede: the approach in one or two sentences, and why it is the simplest one that is right.
2. Draw the shape of the change in a figure with an inline SVG: the layers or the flow of data, with what is new
   marked. Keep labels short; the lines below say what they mean.
3. List what changes where in a table: the place (a file or a module), the change, and why. This is reference.
4. Show any new interface or data shape as code: a <pre><code class="language-ts"> block (or the language it is
   in). Never put code in a paragraph or a block without its language.
5. Give the slices as an ordered list with the class "steps": each item opens with a bold title, says what changes,
   and ends with "Try it:" and what the editor can try once it is done.
6. List the tests that will prove it, and name the promise each one proves.
7. Name the risks and how each is held off, and say what you considered and did not choose, in a note.`,
  html: `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>Remember each reader's place in a paper</title>
<body>

<p class="lede">The paper frame already reports which paragraph is on screen. We keep the last one per reader and paper
in the store, and the paper page asks for it when it opens. No new screen, one new record kind.</p>

<h2>The shape</h2>
<figure>
  <svg viewBox="0 0 760 150" width="100%" role="img" aria-label="Frame to page to server to store">
    <g font-family="system-ui, sans-serif" font-size="14" text-anchor="middle" fill="currentColor">
      <rect x="10" y="40" width="150" height="56" rx="10" fill="none" stroke="currentColor" opacity=".35"/>
      <text x="85" y="73">Paper frame</text>
      <rect x="210" y="40" width="150" height="56" rx="10" fill="none" stroke="currentColor" opacity=".35"/>
      <text x="285" y="73">Paper page</text>
      <rect x="410" y="40" width="150" height="56" rx="10" fill="none" stroke="currentColor" stroke-width="2"/>
      <text x="485" y="73" font-weight="600">Place (new)</text>
      <rect x="610" y="40" width="140" height="56" rx="10" fill="none" stroke="currentColor" opacity=".35"/>
      <text x="680" y="73">Store</text>
      <path d="M160 68h50M360 68h50M560 68h50" stroke="currentColor" opacity=".5"/>
    </g>
  </svg>
  <figcaption>The one new piece is the reader's place, kept beside the paper.</figcaption>
</figure>

<h2>What changes where</h2>
<div class="table">
<table>
  <thead><tr><th>Where</th><th>Change</th><th>Why</th></tr></thead>
  <tbody>
    <tr><td><code>lib/book/place.ts</code></td><td>New: which paragraph to open at</td><td>One pure rule, tested alone</td></tr>
    <tr><td><code>lib/store/places.ts</code></td><td>New: read and write a place</td><td>The store is the only code that talks to the database</td></tr>
    <tr><td><code>app/ui/paper-frame.tsx</code></td><td>Sends the paragraph on screen</td><td>The frame already knows it</td></tr>
  </tbody>
</table>
</div>

<h2>The new shape</h2>
<pre><code class="language-ts">/** Where a reader stopped in one paper. */
export type Place = { reader: string; paper: string; paragraph: number; at: string };

/** The paragraph to open at: a linked line wins, then a change, then the place. */
export function openAt(place: Place | undefined, linked?: number, firstChanged?: number): number | undefined {
  return linked ?? firstChanged ?? place?.paragraph;
}</code></pre>

<h2>The slices</h2>
<ol class="steps">
  <li><b>Keep the place</b> The frame reports the paragraph on screen and the store keeps the last one per reader.
  Try it: read half a paper, then see your place in the paper's history.</li>
  <li><b>Open at the place</b> The paper page asks for the place and opens there, lit for two seconds. Try it: leave
  a paper and come back.</li>
  <li><b>Changed papers and Back to top</b> A changed paper opens at its first changed line, and "Back to top"
  forgets the place. Try it: change a paper you started, then open it.</li>
</ol>

<h2>Tests</h2>
<ul>
  <li>openAt chooses a linked line over a change, and a change over the place (proves "a link always wins").</li>
  <li>One reader's place never moves another reader's paper (proves "your place is only yours").</li>
</ul>

<div class="note">
  <b>Risks and what we did not choose</b>
  <p>Writing on every scroll would flood the store, so the frame reports at most once every five seconds. Keeping the
  place in the browser alone was simpler but would forget it on another browser.</p>
</div>

</body>
</html>`,
};
