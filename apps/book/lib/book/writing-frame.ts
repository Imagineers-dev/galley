// The house style for writing (app/styles/writing.css), made into a sealed paper frame's stylesheet. A frame cannot
// load the book's stylesheets or fonts, so it carries its own copy: the book's tokens under :where(:root), with
// system faces standing in for the web fonts, then the house rules with .writing as the frame's body. Everything stays
// at no weight, so an agent's own rules (its own --ink, its own table) win. scripts/writing-frame.ts writes the result
// to writing-frame.generated.ts, and a test holds that file to these sources. Pure.

const uncommented = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const tight = (css: string) => css.replace(/\s+/g, ' ').replace(/\s*([{};,>])\s*/g, '$1').trim();

// The web faces' variables, which next/font defines in the app; the frame has system faces in their place.
const FACES = "--font-literata:Charter,'Iowan Old Style',Georgia;--font-fraunces:'Iowan Old Style',Charter,Georgia;--font-inter:system-ui,-apple-system";

// What the frame needs that the app's page gives the writing: a box model, the paper's plane and its margins.
const FRAME = ':where(*,*::before,*::after){box-sizing:border-box}:where(body){margin:0;padding:28px 32px;background:var(--surface)}';

/** The frame's stylesheet, from the text of tokens.css and writing.css. */
export function writingFrameCss(tokens: string, writing: string): string {
  const root = /:root\s*\{([^}]*)\}/.exec(uncommented(tokens))?.[1];
  if (!root) throw new Error('tokens.css has no :root block');
  const house = uncommented(writing).replace(/\.writing(?![\w-])/g, 'body');
  // Only the tokens the house uses, and the tokens those are made from. The stamp sets the scheme and --night.
  const declared = new Map(root.split(';').map((d) => d.trim()).filter(Boolean).map((d) => [d.slice(0, d.indexOf(':')).trim(), d] as const));
  const used = new Set<string>(['--night']);
  const visit = (css: string) => {
    for (const [, name] of css.matchAll(/var\((--[\w-]+)/g)) {
      if (used.has(name) || !declared.has(name)) continue;
      used.add(name);
      visit(declared.get(name) as string);
    }
  };
  visit(house);
  const kept = [...declared].filter(([name]) => used.has(name)).map(([, d]) => d);
  return `:where(:root){${tight(kept.join(';'))};${FACES}}${FRAME}${tight(house)}`;
}

/** The text of writing-frame.generated.ts for a stylesheet. */
export const writingFrameModule = (css: string): string =>
  `// Written by scripts/writing-frame.ts from app/styles/tokens.css and app/styles/writing.css (pnpm writing-frame);\n// tests/writing.test.ts fails when it is out of date. Do not edit it by hand.\nexport const WRITING_FRAME_CSS = ${JSON.stringify(css)};\n`;
