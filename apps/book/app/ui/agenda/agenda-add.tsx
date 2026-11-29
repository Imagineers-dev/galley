// Putting something on a day: one line, the work it is about when there is one, and the day when planning ahead.
// What the diary named as next and the work under way are offered as one press each.
import type { Suggestion } from '../../../lib/book/agenda-suggest';
import { dayNamed } from '../../../lib/book/format';
import { changePlan } from '../../agenda-actions';
import { Button } from '../parts/button';
import formStyles from '../asset/attach-form.module.css';
import { PlanButton, type Planning } from './plan-button';
import styles from './agenda.module.css';

/** A suggestion's words on its button, cut at a word near 40 characters so it fits a phone; the whole line is its label. */
const shortened = (text: string) => (text.length <= 44 ? text : `${text.slice(0, 40).replace(/\s+\S*$/, '')}…`);

export function AgendaAdd({ planning, day, days, works, suggestions = [] }: {
  planning: Planning; day?: string; days?: string[]; works: { id: string; title: string }[]; suggestions?: Suggestion[];
}) {
  return (
    <div className={styles.add}>
      {day && suggestions.length > 0 && (
        <div className={styles.suggest}>
          {suggestions.map((s) => (
            <PlanButton key={s.text} planning={planning} kind="small" fields={{ do: 'add', day, text: s.text, work: s.work }} label={`Add to today: ${s.text}`}>+ {shortened(s.text)}</PlanButton>
          ))}
        </div>
      )}
      <form action={changePlan} className={styles.addForm}>
        <input type="hidden" name="book" value={planning.book} />
        <input type="hidden" name="here" value={planning.here} />
        <input type="hidden" name="do" value="add" />
        {day && <input type="hidden" name="day" value={day} />}
        <input className={`${formStyles.field} ${styles.grow}`} name="text" required maxLength={200} placeholder={day ? 'What will you work on today?' : 'What will you work on?'} aria-label="What you will work on" />
        {days && (
          <select className={`${formStyles.field} ${styles.choice}`} name="day" aria-label="The day">
            {days.map((d) => <option key={d} value={d}>{dayNamed(d)}</option>)}
          </select>
        )}
        {works.length > 0 && (
          <select className={`${formStyles.field} ${styles.choice}`} name="work" defaultValue="" aria-label="The work it is about">
            <option value="">Not about one piece of work</option>
            {works.map((w) => <option key={w.id} value={w.id}>{w.title}</option>)}
          </select>
        )}
        <Button kind="small">Add</Button>
      </form>
    </div>
  );
}
