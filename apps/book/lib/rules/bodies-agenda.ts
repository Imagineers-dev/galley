// The shape of a day's plan (lib/book/agenda-types.ts) and the rules for writing one. Refusals are read by agents.
import { z } from 'zod';
import { type Agenda, type AgendaRef, MAX_AGENDA_ITEMS, agendaId } from '../book/agenda-types';
import { itemAt } from '../book/agenda';
import { dayOf, isDay } from '../book/days';
import { type Current, entries } from '../book/views';

const text = z.string().trim().min(1);
const day = z.string().refine(isDay, 'a real date written YYYY-MM-DD');
const key = z.string().min(1).max(60).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'a key is lower-case words joined by hyphens');
const ref = z.object({ day, key }).strict();

export const agendaBodies = {
  agenda: z
    .object({
      day,
      items: z
        .array(
          z.object({
            key,
            text: text.max(200).regex(/^[^\r\n]*$/, 'an item is one line'),
            work: text.optional(),
            added: z.string().datetime({ offset: true }),
            done: z.literal(true).optional(),
            from: ref.optional(),
          }).strict(),
        )
        .max(MAX_AGENDA_ITEMS, `a day holds at most ${MAX_AGENDA_ITEMS} items: a plan, not a backlog`),
      settled: z.array(ref.extend({ as: z.enum(['done', 'let-go']), on: day.optional() }).strict()).max(200).optional(),
    })
    .strict(),
} as const;

const named = (r: AgendaRef) => `${r.day}/${r.key}`;

/**
 * What a new version may not do to the day as it was: rewrite a day that is over, drop an item a later day carries on
 * or settled, or tick an item that was carried on or settled elsewhere. Today is the book's day as the write is made.
 */
function versionRefusals(now: Current, body: Agenda, was: Agenda | undefined): string[] {
  if (body.day < dayOf(Date.now())) return [`${body.day} is over: its plan is kept as it was.`];
  const closed = closedElsewhere(now, body.day);
  const out: string[] = [];
  for (const old of was?.items ?? []) {
    const item = body.items.find((i) => i.key === old.key);
    const ref = named({ day: body.day, key: old.key });
    if (!item && closed.has(ref)) out.push(`"${old.text}" was carried on or settled from another day, so it stays on ${body.day}.`);
    if (item?.done && !old.done && closed.has(ref)) out.push(`"${old.text}" was carried on or settled from another day; tick it there.`);
  }
  return out;
}

/** The items of earlier days already carried on or settled, by any day other than this one. */
function closedElsewhere(now: Current, day: string): Set<string> {
  const closed = new Set<string>();
  for (const a of entries<Agenda>(now, 'agenda').filter((x) => x.body.day !== day)) {
    for (const i of a.body.items) if (i.from) closed.add(named(i.from));
    for (const s of a.body.settled ?? []) closed.add(named(s));
  }
  return closed;
}

/**
 * A day's id is its date's; keys are unique on the day; what an item is about is a piece of work in this book; and an
 * earlier day's item is carried on or settled once, from a later day, and only if that day holds it. Only what this
 * version adds is checked, so a work withdrawn since never stops the day being ticked.
 */
export function agendaRefusals(now: Current, kind: string, id: string, given: Record<string, unknown>): string[] {
  if (kind !== 'agenda') return [];
  const body = given as Agenda;
  const out: string[] = [];
  if (id !== agendaId(body.day)) out.push(`A day's plan has the id ${agendaId(body.day)}.`);
  const keys = body.items.map((i) => i.key);
  for (const k of new Set(keys.filter((k, n) => keys.indexOf(k) !== n))) out.push(`Two items on ${body.day} have the key "${k}".`);
  const was = now.get(id)?.body as Agenda | undefined;
  out.push(...versionRefusals(now, body, was));
  const before = new Set([...(was?.items ?? []).flatMap((i) => [`w:${i.work}`, ...(i.from ? [`f:${named(i.from)}`] : [])]), ...(was?.settled ?? []).map((s) => `s:${named(s)}`)]);
  const closed = closedElsewhere(now, body.day);
  const seen = new Set<string>();
  const closes = (r: AgendaRef, tag: string) => {
    if (before.has(`${tag}:${named(r)}`)) return seen.add(named(r));
    if (r.day >= body.day) out.push(`Only an earlier day's item is carried on or settled; ${r.day} is not before ${body.day}.`);
    else if (!itemAt(now, r)) out.push(`${r.day} holds no item "${r.key}".`);
    else if (closed.has(named(r)) || seen.has(named(r))) out.push(`"${r.key}" of ${r.day} is already carried on or settled.`);
    seen.add(named(r));
  };
  for (const i of body.items) {
    if (i.work && !before.has(`w:${i.work}`) && now.get(i.work)?.kind !== 'work') out.push(`Work "${i.work}" is not a piece of work in this book.`);
    if (i.from) closes(i.from, 'f');
  }
  for (const s of body.settled ?? []) closes(s, 's');
  return out;
}
