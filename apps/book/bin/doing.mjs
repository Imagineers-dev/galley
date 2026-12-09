#!/usr/bin/env node
// A script says what it is doing on a piece of work, so the editor sees it live at the top of the book: what an agent
// says with book_doing, for a script with no agent in it. Naming a part not yet begun marks it under way.
//
//   galley doing --book <name> --work work:<feature>/<slug> [--part <n>] [--repo <name>] [--url <book url>] "<line>"
//
// --repo names the repository whose key is used (<galley home>/<repo>.token, or BOOK_KEY); left out, it is the book's
// name. Exits 0 once the line is shown, 2 for a call it cannot read, and 1 when Galley refuses or is not answering.
import { pathToFileURL } from 'node:url';
import { callBook } from './book-call.mjs';

const FLAGS = ['--book', '--work', '--part', '--repo', '--url'];
const USAGE = 'Usage: galley doing --book <name> --work work:<feature>/<slug> [--part <n>] [--repo <name>] [--url <book url>] "<line>"';

/** The command line read: each flag's value, and the line (the one word group that belongs to no flag). */
export function doingArgs(args) {
  const flags = {};
  const rest = [];
  for (let i = 0; i < args.length; i++) {
    if (FLAGS.includes(args[i])) flags[args[i].slice(2)] = args[++i];
    else rest.push(args[i]);
  }
  const part = flags.part === undefined ? undefined : Number(flags.part);
  const wrong = !flags.book || !flags.work || rest.length !== 1 || !rest[0].trim() || rest[0].startsWith('--') || (part !== undefined && !(Number.isInteger(part) && part >= 1));
  if (wrong) return null;
  return { repo: flags.repo ?? flags.book, url: flags.url, body: { book: flags.book, work: flags.work, ...(part ? { part } : {}), line: rest[0] } };
}

async function main() {
  const read = doingArgs(process.argv.slice(2));
  if (!read) {
    console.error(USAGE);
    process.exitCode = 2;
    return;
  }
  const url = read.url ?? process.env.BOOK_URL ?? 'http://127.0.0.1:3300';
  const call = await callBook(url, '/api/doing', { repo: read.repo, body: read.body });
  if (call.ok) return;
  console.error(call.unreachable ? `Galley at ${url} is not answering, so nobody sees what is being done.` : `Galley ${call.fault ? 'failed' : 'refused'}: ${(call.fault ?? call.refused).join(' ')}`);
  process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
