// One item on a day's plan: a tick, what it is, where it came from and when it was planned, and what can be done with
// it. A moved or settled item stays on its day, quiet, saying what became of it.
import type { PlannedItem } from '../../../lib/book/agenda';
import { plannedAhead } from '../../../lib/book/agenda';
import { addDays } from '../../../lib/book/days';
import { dayBrief, dayNamed, timeOfDay } from '../../../lib/book/format';
import { TextLink } from '../parts/text';
import { PlanButton, type Planning } from './plan-button';
import styles from './agenda.module.css';

export type RowContext = { planning: Planning | null; today: string; work: (id: string) => { title: string; href: string } | undefined };

function fate(item: PlannedItem): string | null {
  const s = item.state;
  if (s.is === 'moved') return `Moved to ${dayNamed(s.to)}`;
  if (s.is === 'settled') return s.as === 'done' ? `Done, marked on ${dayNamed(s.on)}` : `Let go on ${dayNamed(s.on)}`;
  return null;
}

export function AgendaRow({ item, day, cx }: { item: PlannedItem; day: string; cx: RowContext }) {
  const { planning } = cx;
  const done = item.state.is === 'done';
  const open = item.state.is === 'open';
  const work = item.work ? cx.work(item.work) : undefined;
  const when = item.from ? `Carried from ${dayBrief(item.from.day)}`
    : plannedAhead(item, day) ? `Planned on ${dayBrief(item.added)}` : `Added during the day, at ${timeOfDay(item.added)}`;
  const keyed = { day, key: item.key };
  return (
    <li className={styles.row}>
      {planning && (open || done)
        ? <PlanButton planning={planning} fields={{ ...keyed, do: 'done', done: done ? 'no' : 'yes' }} kind={done ? 'ticked' : 'tick'} label={`${item.text}: ${done ? 'done, press to undo' : 'mark done'}`}>{done ? '✓' : ''}</PlanButton>
        : <span className={done ? styles.tickedMark : styles.mark} aria-hidden="true">{done ? '✓' : ''}</span>}
      <div className={styles.body}>
        <p className={open ? styles.text : styles.textDone}>{item.text}</p>
        <p className={styles.meta}>
          {work && <><TextLink href={work.href}>{work.title === item.text ? 'The work' : work.title}</TextLink> · </>}
          {fate(item) ?? when}
        </p>
      </div>
      {planning && open && (
        <div className={styles.actions}>
          <PlanButton planning={planning} fields={{ ...keyed, do: 'move', to: addDays(day < cx.today ? cx.today : day, day < cx.today ? 0 : 1) }}>
            {day < cx.today ? 'Do today' : day === cx.today ? 'Tomorrow' : 'Next day'}
          </PlanButton>
          <PlanButton planning={planning} fields={{ ...keyed, do: 'let-go' }}>Let go</PlanButton>
        </div>
      )}
    </li>
  );
}
