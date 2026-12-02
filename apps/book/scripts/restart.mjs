#!/usr/bin/env node
// pnpm galley:restart, after pulling a new Galley: builds this checkout, applies new migrations, asks about anything new
// to set up on this computer (meetings from Hex), stops the Galley already running on its port, and starts the new build
// there, on macOS, Windows and Linux. It builds and migrates first, so a failure leaves the running Galley as it was,
// and it stops only a server that answers as Galley: anything else on the port is left alone.
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { join } from 'node:path';

const app = join(import.meta.dirname, '..');
const port = Number(process.env.PORT ?? 3300);
const site = `http://127.0.0.1:${port}`;
const say = (line) => console.log(`• ${line}`);
const stop = (line) => {
  console.error(`\n${line}`);
  process.exit(1);
};
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

/** What answers on the port: Galley, something else, or nothing. */
async function answering() {
  const page = await fetch(site, { signal: AbortSignal.timeout(3000) }).then((r) => r.text()).catch(() => null);
  return page === null ? 'nothing' : /<title>Galley<\/title>/.test(page) ? 'galley' : 'other';
}

/** The processes listening on the port, by each system's own tool. */
function listeners() {
  try {
    if (process.platform === 'win32') {
      const out = execFileSync('netstat', ['-ano', '-p', 'TCP'], { encoding: 'utf8', windowsHide: true });
      return [...new Set(out.split(/\r?\n/).filter((l) => /LISTENING/.test(l) && l.includes(`:${port} `)).map((l) => Number(l.trim().split(/\s+/).pop())))];
    }
    const out = execFileSync('lsof', ['-nP', `-iTCP:${port}`, '-sTCP:LISTEN', '-t'], { encoding: 'utf8' });
    return out.split('\n').filter(Boolean).map(Number);
  } catch {
    return []; // lsof answers 1 when nothing listens
  }
}

const run = (args) => spawnSync('pnpm', args, { cwd: app, stdio: 'inherit', shell: process.platform === 'win32' }).status === 0;
const node = (args) => spawnSync(process.execPath, ['--env-file-if-exists=.env.local', ...args], { cwd: app, stdio: 'inherit' }).status === 0;

say('Building the new Galley…');
if (!run(['build'])) stop('The build failed, so the running Galley was left as it was.');
say('Applying new migrations…');
if (!node(['scripts/migrate.ts'])) stop('The migrations did not apply, so the running Galley was left as it was.');
node(['--import', './scripts/ts-resolve.mjs', 'scripts/setup-hex.ts', '--remembering']);

const before = await answering();
if (before === 'other') stop(`Something other than Galley answers at ${site}. Stop it, or run Galley on another port with PORT=.`);
if (before === 'galley') {
  say(`Stopping the Galley at ${site}…`);
  for (const pid of listeners()) {
    try {
      process.kill(pid, 'SIGTERM');
    } catch {
      // already gone
    }
  }
  for (let i = 0; i < 50 && listeners().length; i++) await wait(200);
  if (listeners().length) stop(`The Galley at ${site} did not stop. Stop it in its terminal with Ctrl-C, then run pnpm galley:restart again.`);
}

say(`Starting the new Galley at ${site}.`);
const server = spawn('pnpm', ['start'], { cwd: app, stdio: 'inherit', shell: process.platform === 'win32' });
server.on('exit', (code) => process.exit(code ?? 0));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.kill(signal));
