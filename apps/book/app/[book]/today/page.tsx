// Today in one book: what the editor means to work on here today, what earlier days left unfinished, and the days
// planned ahead. The plan is the editor's; anything else waits for another day.
import { notFound } from 'next/navigation';
import { leftOversBefore, itemsOn, plannedAfter } from '../../../lib/book/agenda';
import { suggestionsFor, workUnderWay } from '../../../lib/book/agenda-suggest';
import { addDays } from '../../../lib/book/days';
import { dayNamed } from '../../../lib/book/format';
import { href } from '../../../lib/routes';
import { planContext, planRefusal, workOf } from '../../../lib/server/agenda';
import { AgendaAdd } from '../../ui/agenda/agenda-add';
import { AgendaDay } from '../../ui/agenda/agenda-days';
import type { RowContext } from '../../ui/agenda/agenda-row';
import { Frame } from '../../ui/frame';
import { Problem } from '../../ui/parts/notice';
import { Section } from '../../ui/parts/section';
import { PageHead, Sheet } from '../../ui/parts/sheet';
import { Empty } from '../../ui/parts/text';

export const dynamic = 'force-dynamic';

export default async function TodayPage({ params, searchParams }: { params: Promise<{ book: string }>; searchParams: Promise<{ plan?: string }> }) {
  const { book } = await params;
  const refused = await planRefusal((await searchParams).plan);
  const { now, day, today, past, editable } = await planContext(book);
  const project = now.get('project');
  if (!project) notFound();
  const planning = editable ? { book, here: href.today(book) } : null;
  const cx: RowContext = { planning, today, work: workOf(book, now) };
  const items = itemsOn(now, day);
  const left = past ? [] : leftOversBefore(now, day);
  const leftDays = [...new Set(left.map((l) => l.day))];
  const ahead = past ? [] : plannedAfter(now, day);
  const works = workUnderWay(now);
  const lede = past ? `What you planned here for ${dayNamed(day)}, as the book stood at the end of it.` : 'What you mean to work on here today. Anything else waits for another day.';

  return (
    <Frame book={book} now={now} trail={[{ label: 'Today' }]}>
      <Sheet>
        <PageHead eyebrow={`Today in ${String(project.body.title)}`} title={dayNamed(day)} lede={lede} />
        {refused && <Problem>{refused}</Problem>}
        {left.length > 0 && (
          <Section title="Left from earlier days" tone="event" lede="Nothing moves on its own. Do each today, tick it if it got done, or let it go.">
            {leftDays.map((d) => <AgendaDay key={d} day={d} named cx={cx} items={left.filter((l) => l.day === d).map((l) => ({ ...l.item, state: { is: 'open' } }))} />)}
          </Section>
        )}
        <Section title={past ? 'The plan' : 'Today'}>
          {items.length ? <AgendaDay day={day} items={items} cx={cx} /> : <Empty>{past ? 'Nothing was planned for this day.' : 'Nothing planned yet. Say what you will work on here today.'}</Empty>}
          {planning && <AgendaAdd planning={planning} day={day} works={works} suggestions={suggestionsFor(now, day)} />}
        </Section>
        {!past && (
          <Section title="Ahead" lede="Plan a day before it comes. It shows up here, and on its morning it is today's plan.">
            {ahead.map((d) => <AgendaDay key={d.day} day={d.day} items={d.items} cx={cx} named />)}
            {planning && <AgendaAdd planning={planning} days={Array.from({ length: 14 }, (_, n) => addDays(today, n + 1))} works={works} />}
          </Section>
        )}
      </Sheet>
    </Frame>
  );
}
