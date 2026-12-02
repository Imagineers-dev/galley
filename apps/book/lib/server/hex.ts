// Reading Hex on this machine, the same way on macOS, Windows and Linux: where its data folder is, which program to
// run, its local API's address and key, and its read-only command line (`hex meetings list|show --json`). Hex's
// commands are run by full path with execFile, never through a shell.
import { execFile } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, join } from 'node:path';
import { promisify } from 'node:util';
import type { HexMeeting, HexShow } from '../book/hex-meeting';
import { SOURCE_ID } from '../book/meeting-types';

const run = promisify(execFile);
const WINDOWS = process.platform === 'win32';

/** Hex's data folder: HEX_APPLICATION_SUPPORT_DIR, or each system's own place. */
export function hexHome(): string {
  if (process.env.HEX_APPLICATION_SUPPORT_DIR) return process.env.HEX_APPLICATION_SUPPORT_DIR;
  if (process.platform === 'darwin') return join(homedir(), 'Library', 'Application Support', 'hex');
  if (WINDOWS) return join(process.env.APPDATA ?? join(homedir(), 'AppData', 'Roaming'), 'hex');
  return join(process.env.XDG_DATA_HOME ?? join(homedir(), '.local', 'share'), 'hex');
}

/** The Hex program: GALLEY_HEX_PATH, then `hex` on PATH (hex.exe on Windows), then where the installers put it. */
export function hexProgram(): string | null {
  if (process.env.GALLEY_HEX_PATH) return existsSync(process.env.GALLEY_HEX_PATH) ? process.env.GALLEY_HEX_PATH : null;
  const name = WINDOWS ? 'hex.exe' : 'hex';
  const onPath = (process.env.PATH ?? '').split(delimiter).filter(Boolean).map((dir) => join(dir, name));
  const installed = process.platform === 'darwin' ? ['/Applications/Hex.app/Contents/MacOS/hex', join(homedir(), 'Applications', 'Hex.app', 'Contents', 'MacOS', 'hex')]
    : WINDOWS ? [join(process.env.LOCALAPPDATA ?? '', 'Programs', 'Hex', 'hex.exe'), join(process.env.ProgramFiles ?? 'C:\\Program Files', 'Hex', 'hex.exe')]
    : ['/usr/bin/hex', '/usr/local/bin/hex'];
  return [...onPath, ...installed].find((p) => existsSync(p)) ?? null;
}

/** Where Hex's local API answers, while Hex is running: from its owner-only discovery file. */
export function hexApi(): { url: string; token: string } | null {
  try {
    const found = JSON.parse(readFileSync(join(hexHome(), 'local-api.json'), 'utf8')) as { port?: number; token?: string };
    return found.port && found.token ? { url: `http://127.0.0.1:${found.port}`, token: found.token } : null;
  } catch {
    return null;
  }
}

async function hexJson<T>(args: string[]): Promise<T> {
  const program = hexProgram();
  if (!program) throw new Error('Galley cannot find Hex. Install it, or set GALLEY_HEX_PATH to the hex program.');
  const { stdout } = await run(program, args, { maxBuffer: 64 * 1024 * 1024, timeout: 60_000, windowsHide: true });
  return JSON.parse(stdout) as T;
}

type Page = { meetings: HexMeeting[]; truncated: boolean };

/** Every meeting that overlaps the time since `sinceMs`, newest first: Hex answers 200 at a time, so older pages are
 * read until none is left. */
export async function meetingsSince(sinceMs: number): Promise<HexMeeting[]> {
  const found: HexMeeting[] = [];
  for (let until: number | undefined, page = 0; page < 50; page++) {
    const args = ['meetings', 'list', '--since', String(sinceMs), ...(until ? ['--until', String(until)] : []), '--limit', '200', '--json'];
    const { meetings, truncated } = await hexJson<Page>(args);
    found.push(...meetings.filter((m) => !found.some((f) => f.id === m.id)));
    if (!truncated || !meetings.length) break;
    until = Math.min(...meetings.map((m) => m.timestamp_ms));
  }
  return found;
}

/** One meeting, whole. An id that is not Hex's shape is never passed to the program. */
export function meetingOf(id: string): Promise<HexShow> {
  if (!SOURCE_ID.test(id)) throw new Error(`"${id}" is not a Hex meeting id.`);
  return hexJson<HexShow>(['meetings', 'show', id, '--json']);
}
