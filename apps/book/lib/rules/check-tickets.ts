// Write rules for tickets: sequential id integrity, parent hierarchy without cycles, valid links, unique Jira keys,
// and safe withdrawal.
import type { Ticket } from '../book/ticket-types';
import { ticketId, ticketKey } from '../book/ticket-types';
import { allTicketRecords } from '../book/tickets';
import type { Current } from '../book/views';
import type { Proposed } from './check';
import { same } from './check-shape';

/** A ticket may sit under another, but never under itself or a descendant. */
function parentCycleRefusals(now: Current, id: string, parent: string): string[] {
  const seen = new Set<string>();
  for (let at: string | undefined = parent; at && !seen.has(at); at = now.get(at)?.body.parent as string | undefined) {
    if (at === id) {
      return [parent === id ? 'A ticket cannot be its own parent.' : `A ticket cannot sit under "${parent}", which sits under it.`];
    }
    seen.add(at);
  }
  return [];
}

/** Refusals for a ticket record; empty when the write is allowed. */
export function ticketRefusals(now: Current, record: Proposed, rawBody: Record<string, unknown>): string[] {
  if (record.kind !== 'ticket') return [];
  const body = rawBody as Ticket;
  const out: string[] = [];
  const existing = now.get(record.id);
  const old = existing?.kind === 'ticket' ? (existing.body as Ticket) : undefined;

  if (record.id !== ticketId(body.number)) {
    out.push(`A ticket's id is ${ticketId(body.number)}, not "${record.id}".`);
  }
  if (old && old.number !== body.number) {
    out.push(`A ticket's number (${old.number}) cannot change.`);
  }
  if (old?.withdrawn && !body.withdrawn) {
    out.push('A withdrawn ticket stays withdrawn.');
  }
  if (body.withdrawn) {
    if (!old) out.push('Only a ticket already in the book can be withdrawn.');
    else if (old.withdrawn) out.push('This ticket is already withdrawn.');
    else {
      const { withdrawn: _w, ...rest } = body;
      if (!same(rest, old)) out.push('Withdrawing a ticket keeps everything else it said.');
      const children = allTicketRecords(now).filter((t) => !t.body.withdrawn && t.body.parent === record.id);
      if (children.length) {
        out.push(`${ticketKey(old.number)} still has active sub-tickets (${children.map((c) => ticketKey(c.body.number)).join(', ')}). Re-parent or withdraw them first.`);
      }
    }
    return out;
  }

  // Validate parent, feature, and work when newly set or changed (so withdrawing one later never traps existing tickets).
  if (body.parent && body.parent !== old?.parent) {
    const parent = now.get(body.parent);
    if (!parent || parent.kind !== 'ticket' || parent.body.withdrawn) {
      out.push(`Parent "${body.parent}" is not an active ticket in this book.`);
    } else {
      out.push(...parentCycleRefusals(now, record.id, body.parent));
    }
  }
  if (body.feature && body.feature !== old?.feature) {
    const feature = now.get(body.feature);
    if (!feature || feature.kind !== 'feature' || feature.body.withdrawn) {
      out.push(`Feature "${body.feature}" is not a feature in this book.`);
    }
  }
  if (body.work && body.work !== old?.work) {
    const work = now.get(body.work);
    if (!work || work.kind !== 'work' || work.body.withdrawn) {
      out.push(`Work "${body.work}" is not a piece of work in this book.`);
    }
  }

  // Enforce 1:1 Jira key uniqueness across active tickets in the book (case-insensitive).
  if (body.jira?.key) {
    const keyUpper = body.jira.key.toUpperCase();
    const conflict = allTicketRecords(now).find(
      (t) => t.id !== record.id && !t.body.withdrawn && t.body.jira?.key.toUpperCase() === keyUpper,
    );
    if (conflict) {
      out.push(`Jira key "${body.jira.key}" is already linked to ${ticketKey(conflict.body.number)}.`);
    }
  }

  return out;
}
