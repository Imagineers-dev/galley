// A repository's script says what it is doing (galley doing): the command reads its line, and the route shows it as
// book_doing would, marks the part under way, and lets a repository change nothing else about a piece's parts.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { doingArgs } from '../bin/doing.mjs';
import { partsId } from '../lib/book/parts';
import { throwawayDatabase } from './helpers/db';

let db: Awaited<ReturnType<typeof throwawayDatabase>>;
let route: typeof import('../app/api/doing/route');
let presence: typeof import('../lib/server/presence');
let writer: typeof import('../lib/write');
let store: typeof import('../lib/store/records');
let key = '';
const WORK = 'work:scene/draft';
const post = (body: object, bearer = key) =>
  route.POST(new Request('http://127.0.0.1:3300/api/doing', { method: 'POST', headers: { host: '127.0.0.1:3300', 'content-type': 'application/json', authorization: `Bearer ${bearer}` }, body: JSON.stringify({ book: 'd', work: WORK, ...body }) }));
const states = async () => ((await store.readCurrent('d')).find((r) => r.id === partsId(WORK))!.body.parts as { state: string }[]).map((p) => p.state);

beforeAll(async () => {
  db = await throwawayDatabase('book_doing');
  route = await import('../app/api/doing/route');
  presence = await import('../lib/server/presence');
  writer = await import('../lib/write');
  store = await import('../lib/store/records');
  const keys = await import('../lib/server/keys');
  key = await keys.issueKey('repo:example-app', ['d'], false);
  const by = 'agent:claude';
  await writer.write('d', { id: 'project', kind: 'project', by, replaces: null, body: { title: 'D', forWriter: 'x' } });
  await writer.write('d', { id: 'feature:scene', kind: 'feature', by, replaces: null, body: { title: 'Scene', slug: 'scene', forWriter: 'x' } });
  await writer.write('d', { id: WORK, kind: 'work', by, replaces: null, body: { feature: 'feature:scene', title: 'Draft', slug: 'draft', on: '2026-12-01', state: 'now', summary: 's', origin: { words: 'w', saidOn: '2026-12-01' } } });
  await writer.write('d', { id: partsId(WORK), kind: 'parts', by, replaces: null, body: { work: WORK, parts: [{ title: 'One', state: 'next' }, { title: 'Two', state: 'next' }] } });
}, 60_000);
afterAll(async () => db?.drop());

describe('the galley doing command', () => {
  it('reads the book, the work, the part and the line, and uses the key of the repository named after the book', () => {
    expect(doingArgs(['--book', 'd', '--work', WORK, '--part', '3', 'Writing the checks'])).toEqual({ repo: 'd', url: undefined, body: { book: 'd', work: WORK, part: 3, line: 'Writing the checks' } });
    expect(doingArgs(['Reviewing', '--repo', 'example-app', '--book', 'd', '--work', WORK])).toMatchObject({ repo: 'example-app', body: { book: 'd', work: WORK, line: 'Reviewing' } });
  });

  it('reads nothing from a call with no line, two lines, no work, or a part that is not a number from 1', () => {
    const base = ['--book', 'd', '--work', WORK];
    for (const args of [base, [...base, 'a', 'b'], ['--book', 'd', 'a'], [...base, '--part', '0', 'a'], [...base, '--part', 'x', 'a'], [...base, ' ']]) expect(doingArgs(args)).toBeNull();
  });
});

describe('a repository saying what it is doing', () => {
  it('is shown under its own name, and marks the part named under way', async () => {
    const answer = await post({ part: 1, line: '  Advisor is designing the slice ' });
    expect([answer.status, await answer.json()]).toEqual([200, { shown: true }]);
    expect(presence.presenceIn('d')[0]).toMatchObject({ who: 'repo:example-app', said: { work: WORK, part: 1, line: 'Advisor is designing the slice' } });
    expect(await states()).toEqual(['now', 'next']);
  });

  it('is shown without a part, and changes no part', async () => {
    expect((await post({ line: 'Running the gate' })).status).toBe(200);
    expect(presence.presenceIn('d')[0].said).toMatchObject({ line: 'Running the gate' });
    expect(presence.presenceIn('d')[0].said?.part).toBeUndefined();
    expect(await states()).toEqual(['now', 'next']);
  });

  it('is refused for a piece or a part the book does not have, an empty line, a wrong key and a book the key is not for', async () => {
    const refused = async (r: Promise<Response>) => { const a = await r; return [a.status, ((await a.json()).refused as string[]).join(' ')]; };
    expect(await refused(post({ work: 'work:scene/none', line: 'x' }))).toEqual([422, '"work:scene/none" is not a piece of work in this book.']);
    expect(await refused(post({ part: 9, line: 'x' }))).toEqual([422, `"${WORK}" has 2 parts; there is no part 9.`]);
    expect((await refused(post({ line: ' ' })))[0]).toBe(422);
    expect((await refused(post({ line: 'x' }, 'not-a-key')))[0]).toBe(401);
    expect(await refused(post({ book: 'elsewhere', line: 'x' }))).toEqual([403, 'This key is not for the "elsewhere" book.']);
  });

  it('cannot declare parts, rename one or mark one done', async () => {
    const parts = (list: object[]) => writer.write('d', { id: partsId(WORK), kind: 'parts', by: 'repo', replaces: null, body: { work: WORK, parts: list } });
    const only = /A repository only marks a part under way/;
    await expect(parts([{ title: 'One', state: 'now' }, { title: 'Two', state: 'next' }, { title: 'Three', state: 'next' }])).rejects.toThrow(only);
    await expect(parts([{ title: 'First', state: 'now' }, { title: 'Two', state: 'next' }])).rejects.toThrow(only);
    await expect(parts([{ title: 'One', state: 'done', tried: 'Try it' }, { title: 'Two', state: 'next' }])).rejects.toThrow(only);
    await expect(parts([{ title: 'One', state: 'next' }, { title: 'Two', state: 'next' }])).rejects.toThrow(only);
  });
});
