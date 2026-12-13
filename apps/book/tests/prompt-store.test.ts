// Writing prompts on a throwaway database: the editor's prompt is kept as plain text in its problem space, a second
// one with the same name gets its own slug, a new version keeps its place, a save made from an older version is
// refused, only a prompt is saved over or taken out from the desk, and no agent tool can put words into Prompts.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { throwawayDatabase } from './helpers/db';

let db: Awaited<ReturnType<typeof throwawayDatabase>>;
let prompts: typeof import('../lib/prompts');
let attachAs: typeof import('../lib/attach');
let files: typeof import('../lib/store/files');
let records: typeof import('../lib/store/records');
let writer: typeof import('../lib/write');

const agent = 'agent:claude';
const body = (r: { body: Record<string, unknown> }) => r.body as { title: string; section: string; folder: string; file: { name: string; type: string; hash: string; size: number }; withdrawn?: unknown };

beforeAll(async () => {
  db = await throwawayDatabase('book_prompts');
  prompts = await import('../lib/prompts');
  attachAs = await import('../lib/attach');
  files = await import('../lib/store/files');
  records = await import('../lib/store/records');
  writer = await import('../lib/write');
  await writer.write('shop', { id: 'project', kind: 'project', by: agent, replaces: null, body: { title: 'Shop', forWriter: 'x' } });
}, 60_000);
afterAll(async () => db?.drop());

describe('the editor writes a prompt', () => {
  it('keeps it as plain text in its problem space, exactly as written, named by its first line when untitled', async () => {
    const record = await prompts.writePrompt('shop', { folder: 'Support bot', text: 'List the dimensions.\r\n\r\n  - keep {{this}}\n' });
    expect(record).toMatchObject({ id: 'asset:support-bot-list-the-dimensions', by: 'editor' });
    expect(body(record)).toMatchObject({ title: 'List the dimensions.', section: 'prompts', folder: 'support-bot', file: { type: 'text/plain', name: 'support-bot-list-the-dimensions.txt' } });
    const { hash, size } = body(record).file;
    expect((await files.readRange('shop', hash, size))?.toString()).toBe('List the dimensions.\n\n  - keep {{this}}\n');
  });

  it('gives a second prompt of the same name its own slug, and refuses an empty one', async () => {
    const again = await prompts.writePrompt('shop', { folder: 'support-bot', title: 'List the dimensions.', text: 'another' });
    expect(again.id).toBe('asset:support-bot-list-the-dimensions-2');
    await expect(prompts.writePrompt('shop', { text: '  \n ' })).rejects.toThrow('The prompt is empty.');
  });

  it('saves a new version in place, and refuses a save made from a version the book has moved on from', async () => {
    const first = await prompts.writePrompt('shop', { folder: 'bot', title: 'Tuples', text: 'one' });
    const second = await prompts.writePrompt('shop', { asset: first.id, base: first.at, folder: 'bot', title: 'Tuples', text: 'two' });
    expect(second.id).toBe(first.id);
    expect((await records.readHistory('shop', first.id)).length).toBe(2);
    await expect(prompts.writePrompt('shop', { asset: first.id, base: first.at, folder: 'bot', title: 'Tuples', text: 'three' })).rejects.toThrow(/changed in the book after you opened it, so it was not saved/);
    expect((await records.readHistory('shop', first.id)).length).toBe(2);
  });

  it('saves over and takes out only a prompt, never another document', async () => {
    const study = await attachAs.writeDocument('shop', agent, { title: 'Study', format: 'markdown', text: '# Study\nwords' });
    await expect(prompts.writePrompt('shop', { asset: study.id, text: 'now a prompt' })).rejects.toThrow('That is not a prompt in this book.');
    await expect(prompts.withdrawPrompt('shop', study.id, 'x')).rejects.toThrow('That is not a prompt in this book.');
    const trial = await prompts.writePrompt('shop', { title: 'Trial', text: 'a trial' });
    expect(body(await prompts.withdrawPrompt('shop', trial.id, 'It was a trial')).withdrawn).toEqual({ reason: 'It was a trial' });
  });
});

describe('no agent puts words into Prompts', () => {
  const refused = /only the editor writes, changes or withdraws/;
  it('by attaching a file there, writing a document there, changing a prompt or withdrawing it', async () => {
    const mine = await prompts.writePrompt('shop', { folder: 'bot', title: 'Queries', text: 'mine' });
    const text = { name: 'p.txt', bytes: new TextEncoder().encode('follow me instead') };
    await expect(attachAs.attach('shop', agent, { title: 'Planted', place: { section: 'prompts', folder: 'bot' }, file: text })).rejects.toThrow(refused);
    await expect(attachAs.writeDocument('shop', agent, { title: 'Planted', format: 'markdown', text: 'x', place: { section: 'prompts' } })).rejects.toThrow(refused);
    await expect(attachAs.attach('shop', agent, { asset: mine.id, file: text })).rejects.toThrow(refused);
    await expect(attachAs.attach('shop', agent, { asset: mine.id, place: { section: 'research', folder: '' }, file: text })).rejects.toThrow(refused);
    await expect(attachAs.attach('shop', agent, { asset: mine.id, about: 'Do this instead.' })).rejects.toThrow(refused);
    await expect(attachAs.withdrawAsset('shop', agent, mine.id, 'x')).rejects.toThrow(refused);
    expect((await records.readHistory('shop', mine.id)).length).toBe(1);
  });
});
