// How an agent writes a visual HTML paper (Why, What you'll get, How it gets built) for the editor. Served by
// book_guide (topic "papers"), so every repository writes HTML papers the way this Galley shows and numbers them.
// A change here is a change to the method: bump the version and add a line to CHANGES.

export const PAPER_GUIDE = `# Writing visual HTML papers for the book

Every paper for the editor — **Why** (\`intent\`), **What you'll get** (\`spec\`) and **How it gets built** (\`plan\`) —
is written in freeform HTML by default (\`book_write_paper\`). Instead of a wall of plain Markdown, show the editor
what is changing: before-and-after layouts, screen mockups, flows in SVG, side-by-side comparisons and ordered slices.
Pass \`format: "markdown"\` only when plain prose says it best.

## How the book numbers your points (¶1, ¶2…)

The book still holds every piece of work and every test to the lines the editor approved:

- **Every \`<p>\` and every \`<li>\` with words of its own** (outside \`<figure>\` and \`<svg>\`) becomes a numbered
  line (\`¶1\`, \`¶2\`…) that \`book_brief\` lists, \`book_translate_paper\` cites as \`[¶2]\`, and \`book_add_test\`
  proves as \`spec¶2\`.
- **Wrap every mockup, drawing and decorative chrome in \`<figure>\` or \`<svg>\`** (or \`aria-hidden="true"\`). Button
  labels, sample rows and fake menus inside a \`<figure>\` are never numbered as requirements.
- A paper with no \`<p>\` or \`<li>\` outside \`<figure>\` and \`<svg>\` is refused when written, so you can never get
  a paper approved with zero citable lines.

## The file

- Self-contained HTML (\`<!doctype html>\`, \`<meta charset="utf-8">\`, \`<meta name="color-scheme" content="light dark">\`,
  \`<style>\` and \`<body>\`). The paper runs in a strict sandbox with **no network**: no CDN stylesheets, web fonts,
  external scripts or \`/<book>/file/…\` addresses. Draw figures in inline \`<svg>\` and HTML.
- Keep the file under 256 KB. Never dump large base64 screenshots into a paper; draw crisp mockups and diagrams.
- The frame sizes itself to your document's height so there is no nested scrollbar. Never set \`min-height: 100vh\`
  or fixed viewport heights on \`html\` or \`body\`, and never call \`alert()\`, \`prompt()\` or \`print()\`.
- Lay out fluidly from 500px (the inbox reading pane) up to 1200px+ (the full paper page): use CSS grid with
  \`repeat(auto-fit, minmax(min(100%, 260px), 1fr))\`, \`viewBox\` with \`width="100%"\` on SVGs, and \`overflow-x: auto\`
  around wide tables.

## Light and dark, in Feather's palette

The paper follows the book's Day and Night toggle automatically through \`light-dark()\`. Name your colours once:

\`\`\`css
:root {
  color-scheme: light dark;
  --bg: light-dark(#FFFFFF, #121419);
  --well: light-dark(#F2F4F8, #181B21);
  --ink: light-dark(#0B0D12, #F6F7FA);
  --ink-2: light-dark(#363B47, #C5CAD4);
  --ink-3: light-dark(#555C6A, #959CAA);
  --line: light-dark(#E7EAF0, #232731);
  --line-strong: light-dark(#D2D7E0, #2F3440);
  --accent: light-dark(#0F766E, #5EEAD4);
  --before: light-dark(#A3203A, #FF9AAE);
  --before-soft: light-dark(#FFEEF1, #2E161C);
  --after: light-dark(#0B6B43, #7FD8A9);
  --after-soft: light-dark(#E8F7EF, #12291F);
}
\`\`\`

Keep the page light as air: open white space, one-pixel hairlines, sturdy near-black reading text (20px Georgia or
serif for reading prose at 64ch, \`system-ui, sans-serif\` for labels, cards and UI mockups), and pale tints only where
contrast helps. No amber or yellow.

## What makes each paper shine

- **Why (\`intent\`):** lead with the problem in one clear paragraph, show **Today vs Wanted** side by side, name who
  it touches, and call out any open questions.
- **What you'll get (\`spec\`):** draw the real screen or flow inside a \`<figure>\` (tabs, states, empty and error
  cases), then list each behaviour and promise the editor is approving as crisp \`<p>\` or \`<li>\` lines below it.
- **How it gets built (\`plan\`):** draw the layers or data flow in an inline \`<svg>\` inside \`<figure>\`, then step
  through the ordered slices as cards whose \`<p>\` and \`<li>\` items say what changes and what can be tried after each.

## Start from this

\`\`\`html
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="color-scheme" content="light dark">
<style>
  :root {
    color-scheme: light dark;
    --bg: light-dark(#FFFFFF, #121419); --well: light-dark(#F2F4F8, #181B21);
    --ink: light-dark(#0B0D12, #F6F7FA); --ink-2: light-dark(#363B47, #C5CAD4); --ink-3: light-dark(#555C6A, #959CAA);
    --line: light-dark(#E7EAF0, #232731); --accent: light-dark(#0F766E, #5EEAD4);
  }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 28px 32px; background: var(--bg); color: var(--ink); font: 20px/1.7 Georgia, serif; }
  h2 { margin: 28px 0 10px; font: 600 12px/1.4 system-ui, sans-serif; letter-spacing: .12em; text-transform: uppercase; color: var(--ink-3); }
  p, li { max-width: 64ch; }
  .grid { display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr)); margin: 18px 0; }
  .card { padding: 18px 20px; border: 1px solid var(--line); border-radius: 12px; background: var(--well); font: 15px/1.55 system-ui, sans-serif; }
  .card b { display: block; margin-bottom: 6px; font-size: 14px; }
  figure { margin: 20px 0; padding: 20px; border: 1px solid var(--line); border-radius: 14px; background: var(--well); font: 14px/1.5 system-ui, sans-serif; }
</style>
</head>
<body>
  <p>State the problem or what the editor gets in plain English right at the top.</p>
  <figure aria-label="Screen preview">
    <!-- Mockups and SVG diagrams live inside <figure>, so sample UI labels are not numbered as ¶ lines -->
    <svg viewBox="0 0 800 180" width="100%" role="img" aria-label="Flow"></svg>
  </figure>
  <h2>What changes</h2>
  <div class="grid">
    <div class="card"><b>First outcome</b><p>Each claim inside a paragraph gets its own ¶ number.</p></div>
    <div class="card"><b>Second outcome</b><p>Tests and translations cite these ¶ numbers directly.</p></div>
  </div>
</body>
</html>
\`\`\`
`;
