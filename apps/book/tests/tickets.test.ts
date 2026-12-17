// Pure views and write rules for tickets: sync state, lookup precedence, parent cycles, unique Jira keys, and withdrawal.
import { describe, expect, it } from 'vitest';
import type { Ticket } from '../lib/book/ticket-types';
import { ticketId } from '../lib/book/ticket-types';
import {
  childrenOf,
  filterTickets,
  groupTicketsByStatus,
  nextTicketNumber,
  resolveTicket,
  syncStateOf,
  ticketCounts,
  ticketsOf,
} from '../lib/book/tickets';
import type { BookRecord } from '../lib/book/types';
import { type Latest, currentOf } from '../lib/book/views';
import { type Proposed, refusals } from '../lib/rules/check';

const T1 = '2026-12-16T10:00:00.000Z';
const T2 = '2026-12-16T10:05:00.000Z';
const T3 = '2026-12-16T10:10:00.000Z';

const baseTicket = (n: number, overrides: Partial<Ticket> = {}): Ticket => ({
  number: n,
  title: `Ticket ${n}`,
  status: 'todo',
  type: 'task',
  priority: 'medium',
  changedAt: T1,
  ...overrides,
});

const rec = (id: string, kind: BookRecord['kind'], body: Record<string, unknown>, at = T1, by = 'agent:coder'): Latest => ({
  book: 'demo',
  id,
  kind,
  at,
  firstAt: at,
  by,
  replaces: null,
  body,
});

const projectRecord = rec('project', 'project', { title: 'Demo', forWriter: 'A demo book.' });
const featureRecord = rec('feature:auth', 'feature', { title: 'Auth', slug: 'auth', forWriter: 'Sign in.' });

describe('ticket views', () => {
  it('computes Jira sync state from changedAt vs jira.syncedAt', () => {
    expect(syncStateOf(baseTicket(1))).toBe('unlinked');
    expect(syncStateOf(baseTicket(1, { jira: { key: 'PROJ-1' } }))).toBe('needs-sync');
    expect(syncStateOf(baseTicket(1, { changedAt: T2, jira: { key: 'PROJ-1', syncedAt: T1 } }))).toBe('needs-sync');
    expect(syncStateOf(baseTicket(1, { changedAt: T1, jira: { key: 'PROJ-1', syncedAt: T1 } }))).toBe('synced');
    expect(syncStateOf(baseTicket(1, { changedAt: T1, jira: { key: 'PROJ-1', syncedAt: T2 } }))).toBe('synced');
  });

  it('never reuses withdrawn ticket numbers and filters withdrawn tickets from active views', () => {
    const now = currentOf([
      projectRecord,
      rec('ticket:1', 'ticket', baseTicket(1)),
      rec('ticket:2', 'ticket', baseTicket(2, { withdrawn: { reason: 'Duplicate' } }), T2),
    ]);
    expect(nextTicketNumber(now)).toBe(3);
    expect(ticketsOf(now).map((t) => t.id)).toEqual(['ticket:1']);
    expect(ticketCounts(now)).toEqual({ total: 1, open: 1, needsSync: 0, unlinked: 1 });
  });

  it('resolves tickets by canonical id, bare number, case-insensitive Jira key, and T-<n>', () => {
    const now = currentOf([
      projectRecord,
      rec('ticket:1', 'ticket', baseTicket(1, { jira: { key: 'PROJ-42' } })),
      rec('ticket:2', 'ticket', baseTicket(2, { jira: { key: 'T-1' } })),
    ]);
    expect(resolveTicket(now, 'ticket:1')?.id).toBe('ticket:1');
    expect(resolveTicket(now, '1')?.id).toBe('ticket:1');
    expect(resolveTicket(now, 'proj-42')?.id).toBe('ticket:1');
    // Exact Jira key takes precedence over local T-<n> when a Jira project uses prefix T-.
    expect(resolveTicket(now, 'T-1')?.id).toBe('ticket:2');
    expect(resolveTicket(now, 'T-2')?.id).toBe('ticket:2');
  });

  it('groups, filters, and finds sub-tickets', () => {
    const now = currentOf([
      projectRecord,
      rec('ticket:1', 'ticket', baseTicket(1, { type: 'epic', status: 'in-progress', jira: { key: 'PROJ-1', syncedAt: T2 } })),
      rec('ticket:2', 'ticket', baseTicket(2, { parent: 'ticket:1', status: 'todo', priority: 'urgent', jira: { key: 'PROJ-2' } })),
      rec('ticket:3', 'ticket', baseTicket(3, { parent: 'ticket:1', status: 'done', type: 'bug' })),
    ]);
    const active = ticketsOf(now);
    expect(childrenOf(active, 'ticket:1').map((c) => c.id)).toEqual(['ticket:2', 'ticket:3']);
    expect(filterTickets(active, { sync: 'needs-sync' }).map((t) => t.id)).toEqual(['ticket:2']);
    expect(filterTickets(active, { type: 'bug' }).map((t) => t.id)).toEqual(['ticket:3']);
    const groups = groupTicketsByStatus(active);
    expect(groups.find((g) => g.status === 'in-progress')?.items.map((t) => t.id)).toEqual(['ticket:1']);
    expect(ticketCounts(now)).toEqual({ total: 3, open: 2, needsSync: 1, unlinked: 1 });
  });
});

describe('ticket write rules', () => {
  it('allows both editor and agent writes for valid tickets', () => {
    const now = currentOf([projectRecord, featureRecord]);
    const body = baseTicket(1, {
      feature: 'feature:auth',
      jira: { key: 'PROJ-10', url: 'https://acme.atlassian.net/browse/PROJ-10' },
    });
    const asEditor: Proposed = { id: ticketId(1), kind: 'ticket', by: 'editor', replaces: null, body };
    const asAgent: Proposed = { id: ticketId(1), kind: 'ticket', by: 'agent:coder', replaces: null, body };
    expect(refusals(now, asEditor)).toEqual([]);
    expect(refusals(now, asAgent)).toEqual([]);
  });

  it('refuses duplicate Jira keys (case-insensitive) and unsafe Jira URLs', () => {
    const now = currentOf([
      projectRecord,
      rec('ticket:1', 'ticket', baseTicket(1, { jira: { key: 'PROJ-10' } })),
    ]);
    const dup: Proposed = {
      id: 'ticket:2',
      kind: 'ticket',
      by: 'editor',
      replaces: null,
      body: baseTicket(2, { jira: { key: 'proj-10' } }),
    };
    expect(refusals(now, dup).join(' ')).toContain('already linked to T-1');

    const badUrl: Proposed = {
      id: 'ticket:3',
      kind: 'ticket',
      by: 'editor',
      replaces: null,
      body: baseTicket(3, { jira: { key: 'PROJ-11', url: 'javascript:alert(1)' } }),
    };
    expect(refusals(now, badUrl).join(' ')).toContain('http(s)');
  });

  it('refuses parent cycles and withdrawing a parent that still has active sub-tickets', () => {
    const now = currentOf([
      projectRecord,
      rec('ticket:1', 'ticket', baseTicket(1, { type: 'epic' })),
      rec('ticket:2', 'ticket', baseTicket(2, { parent: 'ticket:1' })),
    ]);
    const cycle: Proposed = {
      id: 'ticket:1',
      kind: 'ticket',
      by: 'editor',
      replaces: null,
      body: baseTicket(1, { type: 'epic', parent: 'ticket:2', changedAt: T2 }),
    };
    expect(refusals(now, cycle).join(' ')).toContain('sits under it');

    const withdrawParent: Proposed = {
      id: 'ticket:1',
      kind: 'ticket',
      by: 'editor',
      replaces: null,
      body: { ...baseTicket(1, { type: 'epic' }), withdrawn: { reason: 'No longer needed' } },
    };
    expect(refusals(now, withdrawParent).join(' ')).toContain('active sub-tickets');
  });

  it('keeps withdrawn tickets withdrawn', () => {
    const now = currentOf([
      projectRecord,
      rec('ticket:1', 'ticket', baseTicket(1, { withdrawn: { reason: 'Mistake' } }), T2),
    ]);
    const revive: Proposed = {
      id: 'ticket:1',
      kind: 'ticket',
      by: 'editor',
      replaces: null,
      body: baseTicket(1, { changedAt: T3 }),
    };
    expect(refusals(now, revive)).toContain('A withdrawn ticket stays withdrawn.');
  });
});
