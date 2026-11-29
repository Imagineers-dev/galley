// How an agent draws a diagram for the book: an architecture, a flow, a data model, drawn by hand in HTML and SVG,
// never generated from a diagram language. Served by book_guide (topic "diagrams"), so every repository draws the
// way this Galley expects. A change here is a change to the method: bump the version and add a line to CHANGES.

export const DIAGRAM_GUIDE = `# Drawing diagrams for the book

A diagram is one HTML file you draw yourself: a single SVG for the drawing and a <style> for its look. No Mermaid,
no diagram language, no library: you place every box and every line, so the picture says exactly what you mean.
Attach it with \`book_attach\` and \`diagram: true\`, on the feature it explains. The book shows it at the full width
of the page in a frame of the drawing's own shape, with Full screen for walking the team through it.

## What a diagram is for

A reader should understand how the thing works without reading the code: what the parts are, where each runs,
what crosses between them, and which way. Draw what is true now, from the code and the book. When it is a plan,
say so in its title ("Planned: …"). Choose the level the question needs, one level per diagram:

- **Context:** the product as one box, the people who use it, the outside systems it talks to.
- **Containers:** each thing that runs or keeps data (an app, a server, a worker, a database, a queue, a bucket),
  where it runs, and what flows between them.
- **Components:** inside one container, its modules and the calls between them.
- **A flow:** one journey through the parts, its steps numbered in order on the lines.
- **A data model:** the tables or records, their key fields, and how they refer to each other.

At most about 20 parts in one drawing. A bigger system is two diagrams: the containers, then the components of
the one that matters.

## The file

- \`<!doctype html>\`, \`<meta charset="utf-8">\`, \`<meta name="color-scheme" content="light dark">\`, a \`<style>\`
  and one \`<svg>\`. Nothing from the network: no web fonts, scripts or images from elsewhere. Use the system font
  (\`system-ui, sans-serif\`): the book's own fonts are not inside the frame.
- Everything is inside the SVG, title and legend too. The book reads the SVG's \`viewBox\` and gives the frame its
  shape, so anything outside it is cut off or leaves a gap.
- Design at a fixed width: a viewBox 1600 wide (1200 for a small drawing), as tall as it needs. Give the SVG
  \`width="100%"\`, no height, and \`display: block\`, and the page \`margin: 0\`.
- Text is real \`<text>\`, never paths, and at least 14 units tall: the drawing shrinks on small screens, and Full
  screen is how they read the detail. \`role="img"\` with a \`<title>\` and a \`<desc>\` saying in a sentence what it shows.
- Script runs (the file is sandboxed, with no access to the book), but a diagram rarely needs it: CSS \`:hover\`
  can light a part. A link must have \`target="_blank"\`: a link inside the frame cannot move the page around it.

## Light and dark

The diagram follows the reader's day or night. Name each colour once, as a light-dark pair:

\`\`\`css
:root { color-scheme: light dark;
  --bg: light-dark(#F9FAFC, #0C0D11); --box: light-dark(#FFFFFF, #121419); --zone: light-dark(#F2F4F8, #181B21);
  --ink: light-dark(#0B0D12, #F6F7FA); --ink-2: light-dark(#555C6A, #959CAA); --line: light-dark(#D2D7E0, #2F3440);
  --edge: light-dark(#363B47, #C5CAD4); --ours: light-dark(#0F766E, #5EEAD4); --store: light-dark(#7E22CE, #D8B4FE);
  --outside: light-dark(#C2410C, #FDA56B); --people: light-dark(#5B6478, #A3ADC2); }
\`\`\`

Colour names a kind of thing (ours, a store, outside, people), never a state, and the legend says which. Most of
the drawing is ink on box; colour is an accent, a box's top edge or its small kind label, never a fill everywhere.

## Laying it out

1. List the parts and the lines first, as text. Then place the parts on a grid: columns for where things run
   (the person, the machine, the cloud, outside services), rows for layers (what people touch, what serves it,
   what keeps the data). Requests read left to right, or top to bottom.
2. Every part of one rank is the same size; 240 × 96 is a good part. Leave 80 between columns and 64 between rows:
   the lines run in those channels.
3. Size boxes to their words: a character is about 0.6 of the font size wide, so 18-unit text of 20 characters
   needs 216 units, plus 24 of padding on each side.
4. A boundary (where a thing runs, or where trust ends) is a dashed rounded rectangle in \`--zone\`, 24 units
   outside the parts it holds, its name at the top left in small capitals.
5. Lines run straight, with right-angle turns in the channels, never through a box, and do not cross when
   moving a part would avoid it. One arrowhead \`<marker>\` points the way the request or the data goes; an
   exchange both ways is two lines.

## What goes on it

- **A part:** a rounded rectangle (radius 10) with three lines: its name (bold, 18), what it does in a few words
  (14, \`--ink-2\`), and its technology (14, \`--ink-2\`). A store has a store mark; a person, a head and shoulders.
- **A line:** says what crosses it and how ("writes records · HTTPS JSON", "SSE: book changed"), at its middle,
  in text with \`paint-order: stroke; stroke: var(--bg); stroke-width: 6px\` so it reads over the stroke.
- **A flow:** small filled circles on the lines numbering the steps, and the steps listed in a sentence each
  inside the drawing when the labels cannot hold them.
- **Emphasis:** what the reader asked about is drawn heavier (2 units, \`--edge\`), the rest lighter (1.5, \`--line\`).
- **Words:** a title at the top left (26, bold), a subtitle saying what it shows and as of when ("Containers, as
  of 29 Nov 2026"), a legend at the bottom right. The names the book uses, in plain words; no ids.

## Start from this

\`\`\`html
<!doctype html><html><head><meta charset="utf-8"><meta name="color-scheme" content="light dark">
<title>Containers</title><style>
:root { color-scheme: light dark; /* the pairs above */ }
html, body { margin: 0; background: var(--bg); } svg { display: block; font-family: system-ui, sans-serif; }
.zone { fill: var(--zone); stroke: var(--line); stroke-dasharray: 6 6; } .zname { fill: var(--ink-2); font-size: 14px; letter-spacing: .08em; }
.part { fill: var(--box); stroke: var(--line); } .kind { fill: var(--ours); }
.name { fill: var(--ink); font-size: 18px; font-weight: 600; } .role { fill: var(--ink-2); font-size: 14px; }
.edge { stroke: var(--edge); stroke-width: 1.5; fill: none; marker-end: url(#arrow); }
.label { fill: var(--ink-2); font-size: 14px; paint-order: stroke; stroke: var(--bg); stroke-width: 6px; }
.title { fill: var(--ink); font-size: 26px; font-weight: 700; } .sub { fill: var(--ink-2); font-size: 16px; }
</style></head><body>
<svg viewBox="0 0 1600 900" width="100%" role="img" aria-labelledby="t d">
  <title id="t">Containers</title><desc id="d">What runs where, and what flows between the parts.</desc>
  <defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
    <path d="M0 0L10 5L0 10z" fill="var(--edge)"/></marker></defs>
  <text class="title" x="48" y="64">Containers</text><text class="sub" x="48" y="92">As of 29 Nov 2026</text>
  <rect class="zone" x="48" y="128" width="640" height="320" rx="16"/><text class="zname" x="72" y="156">THIS MACHINE</text>
  <rect class="part" x="80" y="184" width="240" height="96" rx="10"/><rect class="kind" x="80" y="184" width="240" height="4"/>
  <text class="name" x="104" y="222">Book server</text><text class="role" x="104" y="246">Reads and writes books</text>
  <text class="role" x="104" y="266">Next.js 16 · Node</text>
  <path class="edge" d="M320 232H400"/><text class="label" x="360" y="226" text-anchor="middle">SQL</text>
</svg></body></html>
\`\`\`

## Before you save

- Open it at the width the book shows it, and full screen. Every word readable, nothing overlapping, no line
  through a box, every line labelled, every arrow the right way, the legend true.
- Check it against the code: every part in the drawing exists, and nothing that runs is missing.
- Look at it in light and in dark.
- Give it an icon that fits (\`book_find_icon\`) and say in \`about\` what it shows. When the system changes, draw it
  again on the same asset (\`asset\`: its id), so the book keeps the earlier drawing.
`;
