// The rules each area of the book keeps on its own, run for every record after the rules every record keeps.
import type { Current } from '../book/views';
import { agendaRefusals } from './bodies-agenda';
import type { Proposed } from './check';
import { governingRefusals } from './check-governing';
import { meetingRefusals } from './check-meetings';
import { oversightRefusals } from './check-oversight';
import { partsRefusals } from './check-parts';
import { promiseRefusals } from './check-promises';
import { switchedRefusals } from './check-switched';
import { ticketRefusals } from './check-tickets';

export const areaRefusals = (now: Current, record: Proposed, body: Record<string, unknown>): string[] => [
  ...governingRefusals(now, record, body),
  ...promiseRefusals(now, record, body),
  ...switchedRefusals(now, record, body),
  ...oversightRefusals(now, record.kind, record.id, body),
  ...agendaRefusals(now, record.kind, record.id, body),
  ...meetingRefusals(now, record, body),
  ...partsRefusals(now, record, body),
  ...ticketRefusals(now, record, body),
];
