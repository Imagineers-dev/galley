// Writes the sealed paper frame's copy of the house style for writing. Run from apps/book after changing
// app/styles/tokens.css or app/styles/writing.css:
//
//   pnpm writing-frame
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { writingFrameCss, writingFrameModule } from '../lib/book/writing-frame';

const root = join(import.meta.dirname, '..');
const read = (path: string) => readFileSync(join(root, path), 'utf8');
const css = writingFrameCss(read('app/styles/tokens.css'), read('app/styles/writing.css'));
writeFileSync(join(root, 'lib/book/writing-frame.generated.ts'), writingFrameModule(css));
console.log(`Wrote lib/book/writing-frame.generated.ts (${(css.length / 1024).toFixed(1)} KB of CSS).`);
