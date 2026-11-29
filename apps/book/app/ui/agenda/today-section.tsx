// Today's plan at the top of a book's front page: the items, ticked off right there, and the way to the whole day.
import { itemsOn, leftOversBefore } from '../../../lib/book/agenda';
import { href } from '../../../lib/routes';
import { planContext, workOf } from '../../../lib/server/agenda';
import { Section } from '../parts/section';
import { Empty, Meta, TextLink } from '../parts/text';
import { AgendaDay } from './agenda-days';

export async function TodaySection({ book, here }: { book: string; here: string }) {
  const { now, day, today, past, editable } = await planContext(book);
  const items = itemsOn(now, day);
  const left = past ? 0 : leftOversBefore(now, day).length;
  const cx = { planning: editable ? { book, here } : null, today, work: workOf(book, now) };
  return (
    <Section title={past ? 'Planned that day' : 'Today'} id="today">
      {items.length ? <AgendaDay day={day} items={items} cx={cx} /> : <Empty>{past ? 'Nothing was planned for this day.' : 'Nothing planned for today yet.'}</Empty>}
      <Meta>
        <TextLink href={href.today(book)}>{items.length ? 'Change today’s plan' : 'Plan today'}</TextLink>
        {left > 0 && ` · ${left} left from earlier days`}
      </Meta>
    </Section>
  );
}
