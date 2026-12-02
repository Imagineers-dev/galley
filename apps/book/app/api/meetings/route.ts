// A recorder on this machine (Hex, through scripts/galley-meetings.mjs) sends a finished meeting to the book it
// belongs to: its notes, chapters and transcript. Sending the same meeting again replaces it.
import { type Arriving, type Turn, keepMeeting } from '../../../lib/meetings';
import { failed, forBook, gate, jsonOf, refuse, reply } from '../../../lib/server/local-route';

export const dynamic = 'force-dynamic';

type Sent = Arriving & { book: string };

/** At most this many turns, each at most this long: the whole transcript is held to 1 MB by writeDocument. */
const MOST_TURNS = 20_000;
const LONGEST_TURN = 20_000;

const isTurn = (t: unknown): t is Turn => {
  const turn = t as Turn;
  return !!turn && Number.isInteger(turn.at) && turn.at >= 0 && typeof turn.who === 'string' && turn.who.length <= 120
    && typeof turn.text === 'string' && turn.text.length <= LONGEST_TURN;
};

export async function POST(request: Request) {
  const gated = await gate(request, 'source');
  if (gated instanceof Response) return gated;
  const body = await jsonOf<Sent>(request);
  if (body instanceof Response) return body;
  const refused = forBook(gated, String(body.book));
  if (refused) return refused;
  // A recorder sends only its own meetings: source:hex writes meeting:hex:…
  if (`source:${String(body.source)}` !== gated.caller.who) return refuse(403, `This key is for ${gated.caller.who}; it cannot send ${String(body.source)}'s meetings.`);
  if (!Array.isArray(body.turns) || !body.turns.length || body.turns.length > MOST_TURNS || !body.turns.every(isTurn)) {
    return refuse(422, `turns is a list of 1 to ${MOST_TURNS} { at (whole seconds), who (≤120), text (≤${LONGEST_TURN}) }.`);
  }
  const { book, source, sourceId, title, startedAt, endedAt, people, summary, chapters, turns } = body;
  try {
    const record = await keepMeeting(String(book), 'repo', { source, sourceId, title, startedAt, endedAt, people, summary, chapters, turns });
    return reply({ recorded: record.id, transcript: record.body.transcript });
  } catch (error) {
    return failed(error);
  }
}
