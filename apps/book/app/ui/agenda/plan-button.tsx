// One press that changes the plan: a small form carrying what to change, posted to the editor's plan action. Drawn
// as a button of the book's own kinds, or as the round tick in front of an item.
import type { ReactNode } from 'react';
import { changePlan } from '../../agenda-actions';
import { Button, type ButtonKind } from '../parts/button';
import styles from './agenda.module.css';

export type Planning = { book: string; here: string };

export function PlanButton({ planning, fields, kind = 'quiet', label, children }: {
  planning: Planning; fields: Record<string, string | undefined>; kind?: ButtonKind | 'tick' | 'ticked'; label?: string; children: ReactNode;
}) {
  return (
    <form action={changePlan} className={styles.inline}>
      <input type="hidden" name="book" value={planning.book} />
      <input type="hidden" name="here" value={planning.here} />
      {Object.entries(fields).map(([name, value]) => value !== undefined && <input key={name} type="hidden" name={name} value={value} />)}
      {kind === 'tick' || kind === 'ticked'
        ? <button type="submit" className={kind === 'ticked' ? styles.ticked : styles.tick} aria-label={label} aria-pressed={kind === 'ticked'}>{children}</button>
        : <Button kind={kind} aria-label={label}>{children}</Button>}
    </form>
  );
}
