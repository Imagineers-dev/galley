// Days of a plan, each under its name: the items as rows, in the order they were planned.
import type { PlannedItem } from '../../../lib/book/agenda';
import { dayNamed } from '../../../lib/book/format';
import { AgendaRow, type RowContext } from './agenda-row';
import styles from './agenda.module.css';

export function AgendaDay({ day, items, cx, named = false }: { day: string; items: PlannedItem[]; cx: RowContext; named?: boolean }) {
  return (
    <div id={`day-${day}`}>
      {named && <h3 className={styles.dayHead}>{dayNamed(day)}</h3>}
      <ul className={styles.list}>{items.map((i) => <AgendaRow key={i.key} item={i} day={day} cx={cx} />)}</ul>
    </div>
  );
}
