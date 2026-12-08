// Who is working in the book right now, first on the page: each agent heard in the last hour, the piece and part it
// is on and what it is doing; then any agent heard without saying where. Kept in memory, so a restart empties it.
import { timeOfDay } from '../../../lib/book/format';
import { titleOf, type Current } from '../../../lib/book/views';
import { type Elsewhere, type Working, partWords } from '../../../lib/book/working';
import { href } from '../../../lib/routes';
import { Item } from '../parts/list';
import { Section } from '../parts/section';
import { Empty, TextLink } from '../parts/text';
import { HeardAgo } from './heard-ago';

const WHY: Record<Elsewhere['why'], string> = {
  unsaid: 'is at work in this book but has not said lately what it is doing.',
  gone: 'is at work in this book; the piece it named is finished or replaced.',
};

export function WorkingNowSection({ book, now, w, shownAt }: { book: string; now: Current; w: Working; shownAt: string }) {
  const on = [...w.byWork.values()].flat().sort((a, b) => b.heard.localeCompare(a.heard));
  return (
    <Section title="Working now" lede="Each agent heard in this book in the last hour: the piece and part it is on, and what it says it is doing.">
      {on.length === 0 && w.elsewhere.length === 0 && <Empty>No agent has been heard in this book in the last hour.</Empty>}
      {on.map((o) => (
        <Item key={`${o.who}~${o.work}`} note={`${o.who} · ${partWords(o)} · ${o.line}`} side={<HeardAgo heard={o.heard} at={timeOfDay(o.heard)} shownAt={shownAt} />}>
          <TextLink href={href.work(book, o.work)}>{titleOf(now, o.work)}</TextLink>
        </Item>
      ))}
      {w.elsewhere.map((e) => (
        <Item key={e.who} side={<HeardAgo heard={e.heard} at={timeOfDay(e.heard)} shownAt={shownAt} />}>{e.who} {WHY[e.why]}</Item>
      ))}
    </Section>
  );
}
