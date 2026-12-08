// A piece of work's parts beside it: each in order with its state, what you can try after it, and, once done, what you
// can try now. Says so when the plan changed after the parts were declared, and when none were declared yet.
import { raise } from '../../../lib/book/format';
import { PARTS_WORDS, partsOf } from '../../../lib/book/parts';
import { wordsOf } from '../../../lib/book/vocabulary';
import type { Current } from '../../../lib/book/views';
import { Item } from '../parts/list';
import { Section } from '../parts/section';
import { StatusPill, statusOf } from '../parts/status';
import { Meta } from '../parts/text';

export function WorkParts({ now, id }: { now: Current; id: string }) {
  const wp = partsOf(now, id);
  if (!wp) return now.get(id)?.body.state === 'now' ? <Section title="Parts"><Meta>{PARTS_WORDS.none}.</Meta></Section> : null;
  const words = wordsOf(now).states;
  return (
    <Section title={`Parts · ${wp.done} of ${wp.parts.length} done`} lede={wp.stale ? `${raise(PARTS_WORDS.stale)}.` : undefined}>
      {wp.parts.map((p) => (
        <Item key={p.n} note={p.state === 'done' ? `Try now: ${p.tried}` : p.tryIt ? `Then you can try: ${p.tryIt}` : undefined}
          side={<StatusPill status={statusOf(p.state)} small>{words[p.state]}</StatusPill>}>
          {p.n}. {p.title}
        </Item>
      ))}
    </Section>
  );
}
