// The pipeline: how many pieces sit at each stage, in one strip, then the pieces themselves, stage by stage, the
// longest there first. A piece that waits on the editor says so in words and in cobalt, the one colour for "your move".
import type { Pipeline } from '../../../lib/book/pipeline';
import type { OnWork } from '../../../lib/book/working';
import { days } from '../../../lib/book/vocabulary';
import { href } from '../../../lib/routes';
import { Card } from '../parts/card';
import { Label, Section } from '../parts/section';
import { Flow } from '../parts/sheet';
import { StatusPill } from '../parts/status';
import { Item } from '../parts/list';
import { TextLink } from '../parts/text';
import styles from './pipeline.module.css';

const since = (n: number) => (n === 0 ? 'today' : days(n));

export function PipelineSection({ book, p, on }: { book: string; p: Pipeline; on: Map<string, OnWork[]> }) {
  const notStarted = p.columns[0].pieces.length;
  const underWay = p.columns.slice(1).reduce((n, c) => n + c.pieces.length, 0);
  // What is under way comes first, stage by stage; what has not started follows.
  const filled = [...p.columns.slice(1), p.columns[0]].filter((c) => c.pieces.length > 0);
  return (
    <Section title="The pipeline" count={`${notStarted} not started · ${underWay} under way · ${p.finished} finished`}
      lede="Every piece of work at the stage it has reached, and how long since it last moved forward.">
      <ol className={styles.strip} aria-label="Pieces at each stage">
        {p.columns.map((c, i) => {
          const waiting = c.pieces.filter((x) => x.waits).length;
          // Work not started is not under way: its cell is never grey, however many it holds.
          const look = !c.pieces.length ? styles.quiet : i === 0 ? styles.queued : styles.cell;
          return (
            <li key={c.name} className={look}>
              <span className={styles.name}>{c.short}</span>
              <span className={styles.number}>{c.pieces.length}</span>
              {waiting > 0 && <span className={styles.waits}>{waiting} on you</span>}
            </li>
          );
        })}
      </ol>
      <Flow>
        {filled.map((c) => (
          <Card key={c.name} flat>
            <Label as="h3">{c.name} · {c.pieces.length}</Label>
            {c.pieces.map((x) => (
              <Item key={x.id} note={x.feature}
                side={<>{on.get(x.id)?.map((o) => <StatusPill key={o.who} status="underway" small>{o.who} on it</StatusPill>)} {x.waits && <StatusPill status="waiting" small>waits on you</StatusPill>} {since(x.days)}</>}>
                <TextLink href={href.work(book, x.id)}>{x.title}</TextLink>
              </Item>
            ))}
          </Card>
        ))}
      </Flow>
    </Section>
  );
}
