// The shape of a ticket record.
import { z } from 'zod';
import { linkTarget } from '../book/links';
import {
  MAX_JIRA_KEY,
  MAX_TICKET_DESCRIPTION,
  MAX_TICKET_TITLE,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  TICKET_TYPES,
} from '../book/ticket-types';

const text = z.string().trim().min(1);
const oneLine = text.regex(/^[^\r\n]*$/, 'must be one line');
const withdrawn = z.object({ reason: oneLine.max(300) }).strict();

const externalUrl = text.refine(
  (u) => {
    const target = linkTarget(u);
    return target !== null && !target.inside;
  },
  'a Jira URL must be an http(s) address',
);

export const ticketJira = z
  .object({
    key: oneLine.max(MAX_JIRA_KEY, `a Jira key is at most ${MAX_JIRA_KEY} characters`),
    url: externalUrl.optional(),
    syncedAt: z.string().datetime().optional(),
    syncedStatus: z.enum(TICKET_STATUSES).optional(),
  })
  .strict();

export const ticketBodies = {
  ticket: z
    .object({
      number: z.number().int().min(1),
      title: oneLine.max(MAX_TICKET_TITLE, `a ticket title is at most ${MAX_TICKET_TITLE} characters`),
      description: z
        .string()
        .refine((s) => Buffer.byteLength(s, 'utf8') <= MAX_TICKET_DESCRIPTION, 'a ticket description is at most 32 KB')
        .optional(),
      status: z.enum(TICKET_STATUSES),
      type: z.enum(TICKET_TYPES),
      priority: z.enum(TICKET_PRIORITIES),
      parent: text.optional(),
      feature: text.optional(),
      work: text.optional(),
      jira: ticketJira.optional(),
      changedAt: z.string().datetime(),
      withdrawn: withdrawn.optional(),
    })
    .strict(),
} as const;
