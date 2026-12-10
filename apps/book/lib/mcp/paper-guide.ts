// How an agent writes for the editor: the craft of the words, when to show rather than tell, and the house style
// every paper and document is set in. Served by book_guide (topic "papers"); the templates for each kind of writing
// come from book_guide({ template }). A change here is a change to the method: bump the version and add to CHANGES.

export const PAPER_GUIDE = `# Writing for the book

Everything you write is read by a person first: the editor, and whoever picks the work up after you. They should
understand it in one reading, see the important things without hunting, and never have to ask you to tidy it.

**Start from a template.** Call \`book_guide\` with \`template\`: \`intent\` (Why), \`spec\` (What you'll get), \`plan\`
(How it gets built), \`research\`, or \`notes\`. Each returns what that kind needs, in order, and a whole HTML file
built from the house style. Replace every sample with the real thing and cut what does not apply.

## The words

- **Answer first.** The first lines say the whole thing: the problem and the outcome, the finding, the decision.
  Detail follows for whoever wants it.
- **A title says what happens, and to whom**, in a few plain words: "A paper opens where you stopped reading",
  not "Reading position persistence".
- **People and things are the subjects; what they do is the verb.** "The server refuses the call", not "refusal
  handling occurs".
- **Start each sentence with what the reader knows, and end it with what is new.** Keep sentences short and words
  everyday. No ids, code names or jargon where a plain word works.
- **Be concrete.** Numbers with units, real sample words in mockups, dates as "3 December 2026".
- **One idea per paragraph**, and every word doing work. Cut the rest.

## Show, don't tell

Choose the form that fits what you are saying. Never write more than three paragraphs in a row without one of these.

| You are saying | Show it as |
|---|---|
| How it is now and how it will be | \`<div class="compare">\` with a \`before\` and an \`after\` |
| Options, or several things side by side | \`<div class="cards">\` of \`card\`s, or a table |
| Anything compared on the same qualities | A table: one row per thing, one column per quality |
| Steps in order, the slices of a plan | \`<ol class="steps">\`, each item opening with a bold title |
| A screen, a state, a flow | A \`<figure>\` (with the class \`screen\` for a screen), drawn in HTML or inline SVG |
| A few numbers that tell the story | \`<div class="stats">\` of \`stat\`s, the number in \`<b>\` |
| Code: a type, a command, a diff | \`<pre><code class="language-ts">\` (or bash, sql, json, css, diff…) |
| Something the reader must not miss | \`<div class="note">\` |
| A question only the editor can settle | \`<div class="ask">\`, with what you recommend |

Code is always in a code block that names its language, so it is coloured; never in a paragraph, never in a block
without a language. Write the code as text (escape \`<\` as \`&lt;\`) and quote the class (\`class="language-ts"\`);
a block holding other markup is shown as written. A short name in a sentence (\`book_brief\`) goes in \`<code>\`. In
Markdown, write a fenced block with its language (\`\`\`ts) and plain Markdown tables: they are set the same way.

## The house style

Every paper and document is set in the book's own house style: reading type, headings, tables with a header row and
hairlines, coloured code, figures, and these components. You write plain, meaningful HTML; you never need a
stylesheet. A paper's own \`<style>\` still wins over the house style wherever it says something, so style a mockup
or improve a part as you need. Use the book's names for colours (\`var(--ink)\`, \`var(--ink-3)\`, \`var(--line)\`,
\`var(--sunk)\`, \`var(--done)\`, \`var(--event)\`); they follow Day and Night.

- **Headings:** \`<h2>\` names a section; \`<h3>\` is a small capital label within one.
- \`lede\`: the opening paragraph, which says the whole thing.
- \`note\` and \`ask\`: an aside, and a question for the editor. Open either with a \`<b>\` label.
- \`compare\` with \`before\` and \`after\`; \`cards\` with \`card\`: grids that fold to one column on a narrow pane.
- \`steps\`: an \`<ol>\` of numbered cards.
- \`stats\` with \`stat\`: big numbers with a label.
- \`tag\`: a small label in a sentence.
- \`screen\`: a \`<figure>\` drawn as a window, for a mockup of the product.
- \`table\`: a wrapper that lets a wide table scroll in a paper. Documents and Markdown add it themselves.

Colour means something in the book: cobalt (\`ask\`) is only what waits on the editor, green is done or wanted, red
is what went wrong or is going away. Never use amber or yellow.

## Papers: how the book numbers your points (¶1, ¶2…)

- **Every \`<p>\` and every \`<li>\` with words of its own** (outside \`<figure>\` and \`<svg>\`) becomes a numbered
  line that \`book_brief\` lists, \`book_translate_paper\` cites as \`[¶2]\`, and \`book_add_test\` proves as \`spec¶2\`.
  So everything the editor approves goes in a \`<p>\` or an \`<li>\`. Table cells and stats are never numbered.
- **Wrap every mockup and drawing in \`<figure>\` or \`<svg>\`** (or \`aria-hidden="true"\`), so its sample words are
  never numbered as requirements.
- A paper with no \`<p>\` or \`<li>\` outside \`<figure>\` and \`<svg>\` is refused.

## Papers: the file

- Self-contained HTML (\`<!doctype html>\`, \`<meta charset="utf-8">\`, \`<title>\`, \`<body>\`). It runs in a sealed
  frame with **no network**: no web fonts, stylesheets, scripts or addresses from elsewhere. Draw in HTML and SVG.
- Keep it under 256 KB. Never paste large base64 screenshots; draw crisp mockups instead.
- The frame takes your document's height. Never set \`min-height: 100vh\` or fixed heights on \`html\` or \`body\`,
  and never call \`alert()\`, \`prompt()\` or \`print()\`.
- It is read from 500px wide (the inbox) to 1200px and more (the full page). The house grids fold by themselves;
  give an SVG a \`viewBox\` and \`width="100%"\`.
- An SVG follows Day and Night only when its colours do: draw with \`currentColor\` (\`fill="currentColor"\` on text,
  \`stroke="currentColor"\` on lines) or the book's names, never a fixed black or white. SVG text is black unless told.

## Documents

Research, notes and studies are written with \`book_write\` and read as pages of the book. Their \`<style>\`,
\`<script>\` and inline SVG are dropped, and only the house classes above are kept, so build them from the house
style alone. Draw a diagram as its own file (\`book_guide\` topic \`diagrams\`) and link to it.
`;
