// A repository's script says what it is doing on a piece of work (galley doing): what an agent says with book_doing,
// for a script with no agent in it, such as one that runs a build step by step.
import { z } from 'zod';
import { doing, said } from '../../../lib/doing';
import { failed, forBook, gate, jsonOf, refuse, reply } from '../../../lib/server/local-route';

const Body = z.object({ book: z.string(), work: said.work, part: said.part.optional(), line: said.line });

export async function POST(request: Request) {
  const gated = await gate(request);
  if (gated instanceof Response) return gated;
  const json = await jsonOf<unknown>(request);
  if (json instanceof Response) return json;
  const body = Body.safeParse(json);
  if (!body.success) return refuse(422, ...body.error.issues.map((i) => `${i.path.join('.') || 'The body'}: ${i.message}`));
  const { book, ...words } = body.data;
  const refused = forBook(gated, book);
  if (refused) return refused;
  try {
    return reply(await doing(book, { who: gated.caller.who, by: 'repo' }, words));
  } catch (error) {
    return failed(error);
  }
}
