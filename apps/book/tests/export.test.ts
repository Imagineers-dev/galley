// Pure tests for portable book export: ZIP creation, HTML-to-Markdown summaries, product & study book trees,
// HTML paper pairing, binary assets, oversight, diary filtering, withdrawn exclusion, and graceful missing bytes.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildBookExport, buildBookExportZip } from '../lib/book/export';
import { htmlToMarkdown } from '../lib/book/export-html';
import { createZip, safeZipPath } from '../lib/book/zip';
import type { BookRecord } from '../lib/book/types';
import { current } from '../lib/book/views';

const rec = (id: string, kind: BookRecord['kind'], body: Record<string, unknown>, at = '2026-12-10T10:00:00.000Z'): BookRecord => ({
  book: 'demo', id, kind, at, by: 'agent:builder', replaces: null, body,
});

describe('zip writer', () => {
  it('sanitizes traversal segments and produces a real unzippable archive', () => {
    expect(safeZipPath('/../foo\\bar/./baz.md')).toBe('foo/bar/baz.md');
    const zip = createZip([
      { path: 'demo/AGENTS.md', data: '# Hello — café\n'.repeat(10) },
      { path: 'demo/AGENTS.md', data: 'duplicate' },
      { path: 'demo/img.png', data: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) },
    ]);
    const dir = mkdtempSync(join(tmpdir(), 'galley-zip-'));
    try {
      const file = join(dir, 'out.zip');
      writeFileSync(file, zip);
      const list = execFileSync('unzip', ['-Z1', file], { encoding: 'utf8' }).trim().split('\n');
      expect(list).toEqual(['demo/AGENTS.md', 'demo/AGENTS-2.md', 'demo/img.png']);
      const text = execFileSync('unzip', ['-p', file, 'demo/AGENTS.md'], { encoding: 'utf8' });
      expect(text).toContain('Hello — café');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('htmlToMarkdown', () => {
  it('extracts structured Markdown while skipping styles, scripts, svgs, and hidden nodes', () => {
    const html = `<!doctype html><html><head><title>T</title><style>body{color:red}</style></head><body>
      <h1>Title</h1><p>Read <a href="https://example.com">the guide</a>.</p>
      <script>alert(1)</script><svg><text>ignored</text></svg><div aria-hidden="true">hidden</div>
      <ul><li>First &amp; best</li><li>Second</li></ul>
      <table><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr></table>
    </body></html>`;
    const md = htmlToMarkdown(html);
    expect(md).toContain('# Title');
    expect(md).toContain('Read [the guide](https://example.com).');
    expect(md).toContain('- First & best');
    expect(md).toContain('| A | B |');
    expect(md).not.toContain('color:red');
    expect(md).not.toContain('alert(1)');
    expect(md).not.toContain('ignored');
    expect(md).not.toContain('hidden');
  });
});

describe('buildBookExport', () => {
  it('exports a full active product book with AGENTS.md, paired HTML+MD papers, sections, oversight, and assets', () => {
    const pngHash = 'a'.repeat(64);
    const slidesHash = 'b'.repeat(64);
    const promptHash = 'c'.repeat(64);
    const missingHash = 'd'.repeat(64);

    const records: BookRecord[] = [
      rec('project', 'project', { title: 'Acme', forWriter: 'The Acme product book.' }),
      rec('feature:auth', 'feature', { title: 'Authentication', slug: 'auth', forWriter: 'How users sign in.', standing: 'Live' }),
      rec('feature:readme', 'feature', { title: 'Readme', slug: 'readme', parent: 'feature:auth', forWriter: 'Child with reserved slug.' }),
      rec('feature:gone', 'feature', { title: 'Old', slug: 'gone', forWriter: 'Removed.', withdrawn: { reason: 'Dropped' } }),
      rec('work:auth/passkeys', 'work', { feature: 'feature:auth', title: 'Add passkeys', slug: 'passkeys', on: '2026-12-01', state: 'now', summary: 'Passwordless login.', origin: { words: 'Add passkeys', saidOn: '2026-12-01' } }),
      rec('paper:auth/passkeys/spec/editor', 'paper', { work: 'work:auth/passkeys', kind: 'spec', for: 'editor', format: 'html', text: '<html><body><h1>Passkey Spec</h1><p>Users tap Touch ID.</p></body></html>' }),
      rec('paper:auth/passkeys/spec/agents', 'paper', { work: 'work:auth/passkeys', kind: 'spec', for: 'agents', format: 'markdown', text: '# Agent Spec\nUse WebAuthn.' }),
      rec('approval:1', 'approval', { paper: 'paper:auth/passkeys/spec/editor', verdict: 'approved', paperAt: '2026-12-10T10:00:00.000Z' }, '2026-12-10T11:00:00.000Z'),
      rec('decision:1', 'decision', { work: 'work:auth/passkeys', question: 'Library?', chosen: 'SimpleWebAuthn', means: 'Standard passkeys', shapes: 'Sign-in', context: 'Browser support', turnedDown: [{ option: 'Custom', whyNot: 'Too risky' }], why: 'Audited.', madeAt: '2026-12-02T00:00:00.000Z' }),
      rec('finding:1', 'finding', { work: 'work:auth/passkeys', text: 'Safari requires user gesture.' }),
      rec('promise:1', 'promise', { feature: 'feature:auth', text: 'Sign-in works with Touch ID.', mustHoldIn: 'app' }),
      rec('asset:shot', 'asset', { title: 'Login Mockup', slug: 'login-mockup', feature: 'feature:auth', file: { name: 'login.png', type: 'image/png', size: 4, hash: pngHash } }),
      rec('asset:deck', 'asset', { title: 'Pitch Deck', slug: 'pitch-deck', section: 'research', folder: 'market/2026', tags: ['pricing'], informs: ['feature:auth'], slides: true, file: { name: 'deck.html', type: 'text/html', size: 42, hash: slidesHash } }),
      rec('asset:prompt', 'asset', { title: 'Review Prompt', slug: 'review-prompt', section: 'prompts', folder: 'code', file: { name: 'review.md', type: 'text/markdown', size: 15, hash: promptHash } }),
      rec('asset:missing', 'asset', { title: 'Lost File', slug: 'lost', section: 'research', file: { name: 'lost.pdf', type: 'application/pdf', size: 100, hash: missingHash } }),
      rec('lesson:1', 'lesson', { rule: 'Never log tokens', why: 'Leaks secrets', from: { words: 'No tokens in logs', saidOn: '2026-12-01' }, areas: ['auth'] }),
      rec('band:1', 'band', { action: 'Deploy to prod', band: 'editor', why: 'Needs sign-off' }),
      rec('diary:2026-12-10', 'diary', { day: '2026-12-10', headline: 'Passkeys started', done: ['Wrote spec'], next: ['Build flow'], waiting: [] }),
      rec('commit:1', 'commit', { work: 'work:auth/passkeys', repo: 'acme', sha: '1234567', subject: 'wip commit', committedAt: '2026-12-10T09:00:00.000Z' }),
    ];

    const files = new Map<string, Uint8Array>([
      [pngHash, new Uint8Array([1, 2, 3, 4])],
      [slidesHash, Buffer.from('<html><body><h1>Slide 1</h1><p>Pricing</p></body></html>')],
      [promptHash, Buffer.from('# Review\nCheck.')],
    ]);

    const result = buildBookExportZip({ book: 'demo', now: current(records), files, today: '2026-12-15', exportedAt: '2026-12-15T08:00:00.000Z' });
    const paths = new Map(result.entries.map((e) => [e.path, e.data]));

    expect(result.filename).toBe('demo-export-2026-12-15.zip');
    expect(paths.has('demo/AGENTS.md')).toBe(true);
    expect(paths.has('demo/CLAUDE.md')).toBe(true);
    expect(paths.has('demo/INDEX.md')).toBe(true);
    expect(paths.has('demo/book.json')).toBe(true);
    expect(paths.has('demo/product/auth/README.md')).toBe(true);
    expect(paths.has('demo/product/auth/item-readme/README.md')).toBe(true);
    expect(paths.has('demo/product/gone/README.md')).toBe(false);
    expect(paths.has('demo/product/auth/work/01-passkeys/papers/what-you-get.editor.html')).toBe(true);
    expect(paths.has('demo/product/auth/work/01-passkeys/papers/what-you-get.editor.md')).toBe(true);
    expect(paths.has('demo/product/auth/work/01-passkeys/papers/what-you-get.agents.md')).toBe(true);
    expect(paths.has('demo/product/auth/work/01-passkeys/decisions.md')).toBe(true);
    expect(paths.has('demo/product/auth/assets/login-mockup.png')).toBe(true);
    expect(paths.has('demo/sections/research/market/2026/pitch-deck.html')).toBe(true);
    expect(paths.has('demo/sections/research/market/2026/pitch-deck.md')).toBe(true);
    expect(paths.has('demo/sections/prompts/code/review-prompt.md')).toBe(true);
    expect(paths.has('demo/oversight/lessons.md')).toBe(true);
    expect(paths.has('demo/oversight/permissions.md')).toBe(true);

    const specMd = String(paths.get('demo/product/auth/work/01-passkeys/papers/what-you-get.editor.md'));
    expect(specMd).toContain('status: "approved"');
    expect(specMd).toContain('Users tap Touch ID.');
    expect(specMd).toContain('[what-you-get.editor.html](./what-you-get.editor.html)');

    const diaryMd = String(paths.get('demo/diary/diary.md'));
    expect(diaryMd).toContain('Passkeys started');
    expect(diaryMd).not.toContain('wip commit');

    expect(result.manifest.warnings).toHaveLength(1);
    expect(result.manifest.warnings[0]).toContain('Lost File');
    expect(result.bytes.length).toBeGreaterThan(200);
  });

  it('adapts root folder and omits product oversight for a study book', () => {
    const records: BookRecord[] = [
      rec('project', 'project', { title: 'Rust Study', forWriter: 'Learning Rust.', kind: 'study' }),
      rec('feature:ownership', 'feature', { title: 'Ownership', slug: 'ownership', forWriter: 'Memory without GC.' }),
      rec('work:ownership/borrowing', 'work', {
        feature: 'feature:ownership', title: 'Borrowing', slug: 'borrowing', on: '2026-12-01', state: 'now', summary: 'Learn references.',
        origin: { words: 'Study borrowing', saidOn: '2026-12-01' },
        pointers: [{ key: 'p1', act: 'read', title: 'The Rust Book Ch.4' }],
      }),
      rec('tick:ownership/borrowing/p1', 'tick', { work: 'work:ownership/borrowing', pointer: 'p1', done: true }),
    ];
    const result = buildBookExport({ book: 'rust', now: current(records), files: new Map(), today: '2026-12-15' });
    const paths = new Set(result.entries.map((e) => e.path));
    expect(paths.has('rust/topics/ownership/README.md')).toBe(true);
    expect(paths.has('rust/oversight/lessons.md')).toBe(false);
    expect(String(result.entries.find((e) => e.path === 'rust/topics/ownership/work/01-borrowing/README.md')?.data)).toContain('- [x] **read**: The Rust Book Ch.4');
  });
});
