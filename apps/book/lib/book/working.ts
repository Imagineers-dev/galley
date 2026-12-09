// Who is working on what right now, from what agents last said and when they were last heard (lib/server/presence.ts).
// Pure. An agent heard in the last hour is shown; after that it is gone. A line it said holds for a quarter of an
// hour, and only while the part it named is not done; after that the agent is at work but has not said on what.
// Whether it is "working now" or only "last heard" is decided on screen, as the minutes pass.
import { SAID_FOR_MINUTES, SHOWN_FOR_MINUTES } from './heard';
import { partsOf } from './parts';
import { type Current, replacedBy } from './views';

/** What one agent last said and when it was last heard, in one book. Times are ISO, UTC. */
export type Presence = { who: string; heard: string; said?: { work: string; part?: number; line: string; at: string } };
/** One agent on one piece of work: its name, the part it is on (of how many), what it said and when, and when it was last heard. */
export type OnWork = { who: string; work: string; part: { n: number; title: string; of: number } | null; line: string; said: string; heard: string };
/** Why an agent at work is on no piece: it said nothing lately, or the piece it named is finished, replaced or gone. */
export type Elsewhere = { who: string; heard: string; why: 'unsaid' | 'gone' };
export type Working = { byWork: Map<string, OnWork[]>; elsewhere: Elsewhere[] };

/** An agent by its name; a repository's script (galley doing) by its repository's. */
const name = (who: string) => who.replace(/^(agent|repo):/, '');
const minutes = (m: number) => m * 60_000;

/** The part an agent is on, in words. */
export const partWords = (on: OnWork) => (on.part ? `Part ${on.part.n} of ${on.part.of}: ${on.part.title}` : 'No part named');

export function working(now: Current, presence: Presence[], at: string): Working {
  const recent = presence.filter((p) => Date.parse(p.heard) >= Date.parse(at) - minutes(SHOWN_FOR_MINUTES));
  const byWork = new Map<string, OnWork[]>();
  const elsewhere: Elsewhere[] = [];
  const replaced = replacedBy(now);
  for (const p of recent) {
    const said = p.said && Date.parse(p.said.at) >= Date.parse(at) - minutes(SAID_FOR_MINUTES) ? p.said : undefined;
    if (!said) {
      elsewhere.push({ who: name(p.who), heard: p.heard, why: 'unsaid' });
      continue;
    }
    const work = now.get(said.work);
    // A piece that is gone, finished or replaced has nobody on it, whatever was said.
    if (work?.kind !== 'work' || work.body.state === 'done' || replaced.has(said.work)) {
      elsewhere.push({ who: name(p.who), heard: p.heard, why: 'gone' });
      continue;
    }
    const wp = partsOf(now, said.work);
    const named = said.part ? wp?.parts[said.part - 1] : undefined;
    // A part marked done since is no longer the one it is on.
    const part = named && named.state !== 'done' && wp ? { n: named.n, title: named.title, of: wp.parts.length } : null;
    byWork.set(said.work, [...(byWork.get(said.work) ?? []), { who: name(p.who), work: said.work, part, line: said.line, said: said.at, heard: p.heard }]);
  }
  return { byWork, elsewhere };
}

/** The pieces being worked on now, the one spoken of latest first, each with everyone on it. */
export const liveWorks = (w: Working): { work: string; on: OnWork[] }[] =>
  [...w.byWork].map(([work, on]) => ({ work, on: [...on].sort((a, b) => b.said.localeCompare(a.said)) })).sort((a, b) => b.on[0].said.localeCompare(a.on[0].said));
