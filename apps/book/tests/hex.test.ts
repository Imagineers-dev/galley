// Hex's finished meetings come in once each, by event or by catching up, and only when Hex is done with them.
import { type Server, createServer } from 'node:http';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { type HexShow, fromHex } from '../lib/book/hex-meeting';

const show = (id: string, more: Partial<HexShow['meeting']> = {}): HexShow => ({
  version: 1,
  meeting: { id, title: 'Studio sync', timestamp_ms: Date.parse('2026-12-01T10:00:00Z'), duration_ms: 600_000, status: 'complete', transcript_source: 'final', speakers: [{ id: 's1', name: 'Asha' }], ...more },
  notes: { title: 'Scene export', summary: 'We agreed to export scenes.' },
  chapters: [{ title: 'Export', start_ms: 0 }, { title: 'Past the end', start_ms: 9_999_999 }],
  entries: [{ source: 'microphone', start_ms: 0, text: 'Hi' }, { source: 'system', start_ms: 2_500, text: 'Hello', speaker: 's1' }],
});

describe("a meeting as Hex shows it", () => {
  it('arrives with its notes, people, chapters and who said what', () => {
    expect(fromHex(show('1790000500000-1002'))).toMatchObject({
      sourceId: '1790000500000-1002', title: 'Scene export', people: ['Asha'], summary: 'We agreed to export scenes.',
      endedAt: '2026-12-01T10:10:00.000Z', chapters: [{ title: 'Export', at: 0 }, { title: 'Past the end', at: 600 }],
      turns: [{ at: 0, who: 'You', text: 'Hi' }, { at: 2, who: 'Asha', text: 'Hello' }],
    });
  });
  it('does not arrive until Hex is finished with it', () => {
    expect(fromHex(show('a1', { status: 'transcribing' }))).toBeNull();
    expect(fromHex(show('a1', { transcript_source: 'rolling' }))).toBeNull();
  });
});

const arrived: string[] = [];
const kept = new Map<string, unknown>();
vi.mock('../lib/sorting/arrive', () => ({ arrive: async (m: { sourceId: string }) => (arrived.push(m.sourceId), null) }));
vi.mock('../lib/store/sorting', () => ({
  keep: async (_k: string, id: string, body: unknown) => void kept.set(id, body),
  one: async (_k: string, id: string) => (kept.has(id) ? { body: kept.get(id) } : null),
}));
vi.mock('../lib/server/hex', async (real) => ({
  ...(await real<typeof import('../lib/server/hex')>()),
  meetingOf: async (id: string) => show(id),
  meetingsSince: async () => [show('old-1').meeting, show('busy', { status: 'recording' }).meeting],
}));

describe('Galley listening to Hex', () => {
  let server: Server;
  beforeAll(async () => {
    server = createServer((req, res) => {
      if (req.headers.authorization !== 'Bearer t0ken') return void res.writeHead(401).end();
      res.writeHead(200, { 'Content-Type': 'text/event-stream' });
      res.write(': keep-alive\n\n');
      setTimeout(() => res.end('data: not json\n\ndata: {"type":"meeting.finished","id":"new-1"}\n\ndata: {"type":"meeting.finished","id":"old-1"}\n\n'), 50);
    });
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    const home = mkdtempSync(join(tmpdir(), 'hex-'));
    writeFileSync(join(home, 'local-api.json'), JSON.stringify({ port: (server.address() as { port: number }).port, token: 't0ken', apiVersion: 1 }));
    process.env.HEX_APPLICATION_SUPPORT_DIR = home;
  });
  afterAll(() => server.close());

  it('catches up, then brings each finished meeting in once, past a bad line, from its data folder on any system', async () => {
    (await import('../lib/server/hex-listener')).listen();
    await vi.waitFor(() => expect(arrived).toEqual(expect.arrayContaining(['old-1', 'new-1'])), { timeout: 3_000 });
    expect(arrived.filter((id) => id === 'old-1')).toHaveLength(1);
    expect(arrived).not.toContain('busy');
  });
});
