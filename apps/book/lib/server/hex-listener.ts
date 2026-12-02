// Galley listens to Hex while both run. Hex says when a meeting is finished (GET /meetings/events, one event per
// meeting); Galley then reads it and lets it arrive. Waiting costs nothing: one open connection Hex keeps alive.
// Hex queues nothing while nobody listens, so on every (re)connect Galley first subscribes, then catches up from the
// newest meeting it handled. A meeting is handled once, by its id; a summary Hex writes later is picked up by one
// second look five minutes after.
import { fromHex, isFinished } from '../book/hex-meeting';
import { arrive } from '../sorting/arrive';
import { keep, one } from '../store/sorting';
import { hexApi, hexProgram, meetingOf, meetingsSince } from './hex';

type Cursor = { endMs: number; ids: string[] };
const CURSOR = 'hex';
const SECOND_LOOK_MS = 5 * 60_000;
const log = (message: string) => console.log(`[hex] ${message}`);

async function cursor(): Promise<Cursor> {
  return (await one<Cursor>('cursor', CURSOR))?.body ?? { endMs: Date.now() - 7 * 86_400_000, ids: [] };
}

/** Brings one finished meeting in. Answers when it ended and whether it had a summary yet. */
async function bring(id: string): Promise<{ endMs: number; hasSummary: boolean }> {
  const meeting = fromHex(await meetingOf(id));
  if (!meeting) return { endMs: 0, hasSummary: true };
  const placed = await arrive(meeting);
  log(`${meeting.title}: ${placed ? `filed in ${placed.book} (${placed.by})` : 'waiting in Arriving'}`);
  return { endMs: Date.parse(meeting.endedAt), hasSummary: meeting.summary !== undefined };
}

let tail: Promise<unknown> = Promise.resolve();

/** Handles one meeting id, once, after every one before it: a live event and catching up never race on the cursor. */
export function handle(id: string): Promise<void> {
  const turn = tail.then(() => handling(id));
  tail = turn.catch(() => undefined);
  return turn;
}

async function handling(id: string): Promise<void> {
  const now = await cursor();
  if (now.ids.includes(id)) return;
  const { endMs, hasSummary } = await bring(id);
  await keep('cursor', CURSOR, { endMs: Math.max(now.endMs, endMs), ids: [...now.ids, id].slice(-500) });
  if (!hasSummary) setTimeout(() => void bring(id).catch((e) => log(`second look at ${id}: ${String(e)}`)), SECOND_LOOK_MS).unref();
}

/** Every finished meeting since the cursor that was not handled yet, oldest first. */
export async function catchUp(): Promise<void> {
  const meetings = await meetingsSince((await cursor()).endMs);
  for (const m of meetings.filter(isFinished).reverse()) await handle(m.id).catch((e) => log(`${m.id}: ${String(e)}`));
}

/** Reads Hex's event stream until it closes; resolves when it does. */
async function subscribe(api: { url: string; token: string }, connected: () => void): Promise<void> {
  const response = await fetch(`${api.url}/meetings/events`, { headers: { Authorization: `Bearer ${api.token}`, Accept: 'text/event-stream' } });
  if (!response.ok || !response.body) throw new Error(`Hex answered ${response.status}`);
  connected();
  log('listening for finished meetings');
  void catchUp().catch((e) => log(`catching up: ${String(e)}`));
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let pending = '';
  for (let read = await reader.read(); !read.done; read = await reader.read()) {
    pending += decoder.decode(read.value, { stream: true });
    const lines = pending.split('\n');
    pending = lines.pop() ?? '';
    for (const line of lines) {
      if (!line.startsWith('data:')) continue;
      let event: { type?: string; id?: string };
      try {
        event = JSON.parse(line.slice(5));
      } catch {
        continue; // one bad line is skipped, not a reason to drop the connection
      }
      if (event.type === 'meeting.finished' && event.id) await handle(event.id).catch((e) => log(`${event.id}: ${String(e)}`));
    }
  }
}

/** Where listening stands on this computer, for the Sorting page to say. */
export type HexState = 'listening' | 'not-running' | 'not-installed' | 'off';
let state: HexState = 'off';
export const hexState = (): HexState => state;

let started = false;

/** Starts listening, once per server. Waits 5 seconds after Hex goes away, doubling to 5 minutes. */
export function listen(): void {
  if (started) return;
  started = true;
  const loop = async (wait: number): Promise<void> => {
    const api = hexApi();
    state = !hexProgram() ? 'not-installed' : api ? state : 'not-running';
    try {
      if (api) {
        await subscribe(api, () => (state = 'listening'));
        wait = 5_000;
      }
    } catch (error) {
      if (api) log(`not connected: ${String(error)}`);
    }
    if (state === 'listening') state = 'not-running';
    setTimeout(() => void loop(Math.min(wait * 2, 300_000)), wait).unref();
  };
  void loop(5_000);
}
