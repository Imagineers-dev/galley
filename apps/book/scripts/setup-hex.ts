// pnpm galley:hex, and the last step of pnpm galley:setup: asks whether to bring meetings from Hex into Galley, and if
// so sets up what Galley can: finds Hex, offers to turn on its Meetings, and gives the sorting agent its key. Safe to
// run again: it creates only what is missing. It never installs Hex or changes it without asking.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { galleyHome } from '../bin/galley-config.mjs';
import { issueKey, revokeKeys } from '../lib/server/keys';
import { hexProgram } from '../lib/server/hex';

const say = (done: boolean, line: string) => console.log(`${done ? '✓' : '•'} ${line}`);
/** --yes answers every question yes, for setting up without a person at the keyboard. */
const yes = process.argv.includes('--yes');
const asking = process.stdin.isTTY && !yes;

async function ask(question: string): Promise<boolean> {
  if (!asking) return yes;
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = (await rl.question(`${question} [y/N] `)).trim().toLowerCase();
  rl.close();
  return answer === 'y' || answer === 'yes';
}

const INSTALL: Record<string, string> = {
  darwin: 'brew install --cask anomalyco/tap/hex   (or the DMG at https://anoma.ly/hex/download/macos-arm64-dmg)',
  win32: 'the installer at https://anoma.ly/hex/download/windows-x64-setup',
  linux: 'curl -fsSL https://anoma.ly/hex/install-linux.sh | sh   (or the .deb or .rpm at https://github.com/anomalyco/hex)',
};

const keyFile = join(galleyHome(), 'agents', 'sorter.token');
if (existsSync(keyFile)) {
  say(true, 'Meetings from Hex are set up: the sorting agent has its key.');
  process.exit(0);
}
if (!asking && !yes) {
  console.log('• To bring meetings from Hex into Galley later: pnpm galley:hex');
  process.exit(0);
}
console.log('\nHex records your calls and writes their transcripts on this computer. Galley can file each meeting into');
console.log('the book it was about: by your rules, by a sorting agent, or by you.');
if (!(await ask('Do you want to set up Hex for meetings?'))) {
  console.log('• Skipped. Run pnpm galley:hex whenever you want it.');
  process.exit(0);
}

// 1. Hex itself: Galley never installs it, only says how.
const hex = hexProgram();
if (!hex) {
  console.log(`\n• Hex is not installed. Install it with ${INSTALL[process.platform] ?? 'the download at https://github.com/anomalyco/hex'},`);
  console.log('  open it once, then run pnpm galley:hex again.');
  process.exit(0);
}
say(true, `Found Hex at ${hex}.`);

// 2. Its Meetings, off by default: read it, and turn it on only when asked.
const read = spawnSync(hex, ['settings', 'get', 'meetings.enabled'], { encoding: 'utf8', windowsHide: true });
const on = /\btrue\b/.test(read.stdout);
if (read.status !== 0) say(false, 'Hex is not running, so Galley cannot see whether Meetings is on. Open Hex and turn on Meetings in its settings.');
else if (on) say(true, 'Meetings is on in Hex.');
else if (await ask('Meetings is off in Hex. Turn it on now?')) {
  const set = spawnSync(hex, ['settings', 'set', 'meetings.enabled', 'true'], { encoding: 'utf8', windowsHide: true });
  say(set.status === 0, set.status === 0 ? 'Turned on Meetings in Hex.' : `Hex did not turn it on: ${set.stderr.trim()}`);
} else say(false, 'Meetings stays off in Hex; turn it on in its settings when you are ready.');

// 3. The sorting agent's key: it reads what waits to be sorted and each book's outline, and writes no book.
await revokeKeys('agent:sorter'); // a key whose file was lost stops working; one live key per caller
const token = await issueKey('agent:sorter', [], false, true);
mkdirSync(join(galleyHome(), 'agents'), { recursive: true, mode: 0o700 });
writeFileSync(keyFile, `${token}\n`, { mode: 0o600 });
say(false, `Gave the sorting agent its key, in ${keyFile}.`);

console.log('\nGalley listens to Hex whenever both are running; a meeting arrives within seconds of Stop.');
console.log('Your rules and the Sorting page are in every book, under Keeping watch.');
console.log(`To let an agent sort the rest, schedule it in Claude with the prompt in ${join(import.meta.dirname, 'sorting-agent.md')}.`);
process.exit(0);
