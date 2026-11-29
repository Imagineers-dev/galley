// Planning a day through the real write queue and store: adding, ticking, moving, letting go, and what an earlier day
// leaves over. Runs on a throwaway database.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { throwawayDatabase } from './helpers/db';

let db: Awaited<ReturnType<typeof throwawayDatabase>>;
let store: typeof import('../lib/store/records');
let writer: typeof import('../lib/write');
let agenda: typeof import('../lib/agenda');
let views: typeof import('../lib/book/agenda');
let book: typeof import('../lib/book/views');

// Days relative to the real one, because the rules never let a day that is over be rewritten.
const after = (n: number) => { const d = new Date(Date.now() + n * 86_400_000); return new Intl.DateTimeFormat('en-CA', { timeZone: 'UTC' }).format(d); };
const MON = after(3);
const TUE = after(4);
const WED = after(5);
const THU = after(6);
const now = async (name: string) => book.currentOf(await store.readCurrent(name));
const texts = async (name: string, day: string) => (await now(name)).get(`agenda:${day}`)?.body.items as { key: string; text: string }[];

async function start(name: string) {
  await writer.write(name, { id: 'project', kind: 'project', by: 'agent:a', replaces: null, body: { title: 'T', forWriter: 'x' } });
  await writer.write(name, { id: 'feature:f', kind: 'feature', by: 'agent:a', replaces: null, body: { title: 'F', slug: 'f', forWriter: 'x' } });
}

beforeAll(async () => {
  db = await throwawayDatabase('book_agenda');
  store = await import('../lib/store/records');
  writer = await import('../lib/write');
  agenda = await import('../lib/agenda');
  views = await import('../lib/book/agenda');
  book = await import('../lib/book/views');
});
afterAll(() => db.drop());

describe('planning a day', () => {
  it('adds items for today and days ahead, with keys from their words, and ticks them off', async () => {
    await start('plans');
    await agenda.changeAgenda('plans', 'editor', MON, { do: 'add', day: MON, text: 'Ship the  pricing page' });
    await agenda.changeAgenda('plans', 'editor', MON, { do: 'add', day: MON, text: 'Ship the pricing page' });
    await agenda.changeAgenda('plans', 'agent:a', MON, { do: 'add', day: WED, text: 'Write the launch post' });
    expect((await texts('plans', MON)).map((i) => [i.key, i.text])).toEqual([['ship-the-pricing-page', 'Ship the pricing page'], ['ship-the-pricing-page-2', 'Ship the pricing page']]);
    await agenda.changeAgenda('plans', 'editor', MON, { do: 'done', day: MON, key: 'ship-the-pricing-page', done: true });
    expect(views.openOn(await now('plans'), MON).map((i) => i.key)).toEqual(['ship-the-pricing-page-2']);
    expect(views.plannedAfter(await now('plans'), MON).map((d) => d.day)).toEqual([WED]);
  });

  it('never writes into a day that is over, and refuses work that is not in the book', async () => {
    await expect(agenda.changeAgenda('plans', 'editor', TUE, { do: 'add', day: MON, text: 'Late' })).rejects.toThrow(/is over/);
    await expect(agenda.changeAgenda('plans', 'editor', MON, { do: 'add', day: MON, text: 'X', work: 'work:f/none' })).rejects.toThrow(/not a piece of work/);
  });

  it('keeps what a day left over until it is carried, done after all, or let go, and never closes it twice', async () => {
    const left = async () => views.leftOversBefore(await now('plans'), TUE).map((l) => `${l.day}/${l.item.key}`);
    expect(await left()).toEqual([`${MON}/ship-the-pricing-page-2`]);
    await agenda.changeAgenda('plans', 'editor', TUE, { do: 'move', day: MON, key: 'ship-the-pricing-page-2', to: TUE });
    expect(await left()).toEqual([]);
    expect(views.itemsOn(await now('plans'), MON)[1].state).toEqual({ is: 'moved', to: TUE });
    expect((await texts('plans', MON)).length).toBe(2); // Monday keeps its plan as it was
    await expect(agenda.changeAgenda('plans', 'editor', TUE, { do: 'move', day: MON, key: 'ship-the-pricing-page-2', to: WED })).rejects.toThrow(/moved to/);
    // Let go of the carried item on Tuesday: settled there, so Monday's item does not come back as left over.
    const carried = (await texts('plans', TUE))[0].key;
    await agenda.changeAgenda('plans', 'editor', TUE, { do: 'let-go', day: TUE, key: carried });
    expect(views.leftOversBefore(await now('plans'), WED)).toEqual([]);
    expect(views.itemsOn(await now('plans'), MON)[1].state).toEqual({ is: 'settled', as: 'let-go', on: TUE });
  });

  it('settles a past item as done from today, and moves a plan ahead leaving a trace on its day', async () => {
    await start('ahead');
    await agenda.changeAgenda('ahead', 'editor', MON, { do: 'add', day: MON, text: 'Call the bank' });
    await agenda.changeAgenda('ahead', 'editor', TUE, { do: 'done', day: MON, key: 'call-the-bank', done: true });
    expect(views.itemsOn(await now('ahead'), MON)[0].state).toEqual({ is: 'settled', as: 'done', on: TUE });
    await agenda.changeAgenda('ahead', 'editor', TUE, { do: 'add', day: TUE, text: 'Review the deck' });
    await agenda.changeAgenda('ahead', 'editor', TUE, { do: 'move', day: TUE, key: 'review-the-deck', to: WED });
    expect(views.openOn(await now('ahead'), TUE)).toEqual([]);
    expect(views.openOn(await now('ahead'), WED).map((i) => [i.text, i.from])).toEqual([['Review the deck', { day: TUE, key: 'review-the-deck' }]]);
  });

  it('refuses a plan record an agent writes by hand that carries an item twice', async () => {
    const body = { day: WED, items: [{ key: 'again', text: 'Again', added: new Date().toISOString(), from: { day: TUE, key: 'review-the-deck' } }] };
    await expect(writer.write('ahead', { id: `agenda:${THU}`, kind: 'agenda', by: 'agent:a', replaces: null, body: { ...body, day: THU } })).rejects.toThrow(/already carried on or settled/);
  });

  it("puts today's plan first in the pick-up, before what the diary suggested", async () => {
    const { pickup } = await import('../lib/book/pickup');
    await start('pick');
    await writer.write('pick', { id: `diary:${MON}`, kind: 'diary', by: 'agent:a', replaces: null, body: { day: MON, done: [], next: ['Tidy the README'], waiting: [] } });
    expect(pickup('pick', await now('pick'), 'editor', TUE).first).toBe('Tidy the README');
    await agenda.changeAgenda('pick', 'editor', TUE, { do: 'add', day: TUE, text: 'Fix the login bug' });
    const p = pickup('pick', await now('pick'), 'editor', TUE);
    expect(p.first).toBe("Today's plan: Fix the login bug");
    expect(p.today.toDo).toEqual([{ key: 'fix-the-login-bug', text: 'Fix the login bug', plannedAhead: true }]); // written before Tuesday began
  });

  it('keeps a done item, settles a let-go copy on the real day, and refuses lines too long', async () => {
    await start('review');
    await agenda.changeAgenda('review', 'editor', MON, { do: 'add', day: MON, text: 'Done thing' });
    await agenda.changeAgenda('review', 'editor', MON, { do: 'done', day: MON, key: 'done-thing', done: true });
    await expect(agenda.changeAgenda('review', 'agent:a', MON, { do: 'let-go', day: MON, key: 'done-thing' })).rejects.toThrow(/is done/);
    await agenda.changeAgenda('review', 'editor', MON, { do: 'add', day: MON, text: 'Later thing' });
    await agenda.changeAgenda('review', 'editor', MON, { do: 'move', day: MON, key: 'later-thing', to: WED });
    await agenda.changeAgenda('review', 'editor', MON, { do: 'let-go', day: WED, key: 'later-thing' });
    expect(views.itemsOn(await now('review'), MON)[1].state).toEqual({ is: 'settled', as: 'let-go', on: MON });
    await expect(agenda.changeAgenda('review', 'editor', MON, { do: 'add', day: MON, text: 'x'.repeat(201) })).rejects.toThrow(/200 characters/);
  });

  it('refuses impossible dates, a day that is over, and dropping an item a later day carries on', async () => {
    const days = await import('../lib/book/days');
    expect([days.isDay('2026-11-31'), days.isDay('2026-13-01'), days.isDay('2026-11-30')]).toEqual([false, false, true]);
    await expect(agenda.changeAgenda('review', 'agent:a', MON, { do: 'add', day: '2026-11-31', text: 'Phantom' })).rejects.toThrow(/YYYY-MM-DD/);
    const at = new Date().toISOString();
    await expect(writer.write('review', { id: 'agenda:2020-01-01', kind: 'agenda', by: 'agent:a', replaces: null, body: { day: '2020-01-01', items: [{ key: 'old', text: 'Old', added: at }] } })).rejects.toThrow(/is over/);
    const monday = (await now('review')).get(`agenda:${MON}`)?.body as { day: string; items: { key: string }[] };
    const dropped = { ...monday, items: monday.items.filter((i) => i.key !== 'later-thing') };
    await expect(writer.write('review', { id: `agenda:${MON}`, kind: 'agenda', by: 'agent:a', replaces: null, body: dropped })).rejects.toThrow(/stays on/);
  });
});
