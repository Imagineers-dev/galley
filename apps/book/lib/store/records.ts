// The only code that talks to ClickHouse. Every read names one book; nothing is updated or deleted, a change is a
// new record. "Current" means the latest version of each id, computed in ClickHouse, with when the id first appeared.
import type { BookRecord } from '../book/types';
import type { Latest } from '../book/views';
import type { WorkState } from '../book/work-history';
import { client, toClickhouseTime, toIso } from './client';

type Row = Omit<BookRecord, 'body'> & { body: string };
type LatestRow = { bk: string; id: string; v: [BookRecord['kind'], string, string | null, string]; lastAt: string; firstAt: string; writers: string[]; answeredFor: string[] };

const parse = (row: Row): BookRecord => ({ ...row, at: toIso(row.at), body: JSON.parse(row.body) });

/** The latest version of every id in one book, as it stood at `asOf` (an ISO time) when given. */
export async function readCurrent(book: string, options: { asOf?: string } = {}): Promise<Latest[]> {
  const cut = options.asOf ? "AND at <= {asOf:DateTime64(3, 'UTC')}" : '';
  const result = await client.query({
    // One whole version wins per id (a tuple), never fields from different versions. Output names differ from the
    // columns, or ClickHouse would read \`at\` inside argMax as the alias. \`book\` comes from the row itself.
    query: `SELECT book AS bk, id, argMax(tuple(kind, by, replaces, body), at) AS v, toString(max(at)) AS lastAt,
                   toString(min(at)) AS firstAt, groupUniqArray(records.by) AS writers,
                   groupUniqArrayArrayIf(arrayConcat(JSONExtract(records.body, 'serves', 'Array(String)'), JSONExtract(records.body, 'provenAtStart', 'Array(String)')), records.kind = 'work') AS answeredFor
            FROM records WHERE book = {book:String} ${cut} GROUP BY book, id`,
    query_params: { book, ...(options.asOf ? { asOf: toClickhouseTime(options.asOf) } : {}) },
    format: 'JSONEachRow',
  });
  return (await result.json<LatestRow>()).map(({ bk, id, v: [kind, by, replaces, body], lastAt, firstAt, writers, answeredFor }) => ({
    book: bk, id, kind, at: toIso(lastAt), by, replaces, body: JSON.parse(body), firstAt: toIso(firstAt), writers, ...(answeredFor.length ? { answeredFor } : {}),
  }));
}

/** Every version one id has had in one book, oldest first. */
export async function readHistory(book: string, id: string): Promise<BookRecord[]> {
  const result = await client.query({
    query: `SELECT book, id, kind, toString(at) AS at, by, replaces, body FROM records
            WHERE book = {book:String} AND id = {id:String} ORDER BY records.at`,
    query_params: { book, id },
    format: 'JSONEachRow',
  });
  return (await result.json<Row>()).map(parse);
}

/** The state of every version of every piece of work in one book, oldest first, up to `asOf` when given: what the
    days work began and was finished are read from. Only the state leaves the database, not the whole body. */
export async function workStates(book: string, options: { asOf?: string } = {}): Promise<WorkState[]> {
  const cut = options.asOf ? "AND at <= {asOf:DateTime64(3, 'UTC')}" : '';
  const result = await client.query({
    // The time is read out under another name, or ClickHouse would read \`at\` in the cut as the string.
    query: `SELECT id, toString(at) AS written, JSONExtractString(body, 'state') AS state FROM records
            WHERE book = {book:String} AND startsWith(id, 'work:') AND kind = 'work' ${cut} ORDER BY records.at`,
    query_params: { book, ...(options.asOf ? { asOf: toClickhouseTime(options.asOf) } : {}) },
    format: 'JSONEachRow',
  });
  return (await result.json<{ id: string; written: string; state: string }>()).map(({ id, written, state }) => ({ id, at: toIso(written), state }));
}

/** The days (YYYY-MM-DD in `timeZone`) on which one book has records, oldest first. */
export async function days(book: string, timeZone: string): Promise<string[]> {
  const result = await client.query({
    query: 'SELECT DISTINCT toString(toDate(at, {zone:String})) AS day FROM records WHERE book = {book:String} ORDER BY day',
    query_params: { book, zone: timeZone },
    format: 'JSONEachRow',
  });
  return (await result.json<{ day: string }>()).map((row) => row.day);
}

/** The latest time written in one book, or null: the write queue starts its clock after it. */
export async function latestAt(book: string): Promise<string | null> {
  const result = await client.query({
    query: 'SELECT toString(max(at)) AS at, count() AS n FROM records WHERE book = {book:String}',
    query_params: { book },
    format: 'JSONEachRow',
  });
  const [row] = await result.json<{ at: string; n: string }>();
  return row && Number(row.n) > 0 ? toIso(row.at) : null;
}

/** The book that holds a meeting, live (not moved away or withdrawn), or null: for meetings kept before sorting. */
export async function bookHolding(id: string): Promise<string | null> {
  const result = await client.query({
    query: `SELECT book FROM records WHERE kind = 'meeting' AND id = {id:String} GROUP BY book
            HAVING JSONHas(argMax(body, at), 'withdrawn') = 0 LIMIT 1`,
    query_params: { id },
    format: 'JSONEachRow',
  });
  return (await result.json<{ book: string }>())[0]?.book ?? null;
}

/** The latest project and feature records of every book: what an outline is made of, without reading books whole. */
export async function outlineRecords(): Promise<{ book: string; id: string; kind: string; body: Record<string, unknown> }[]> {
  const result = await client.query({
    query: `SELECT book, id, argMax(tuple(kind, body), at) AS v FROM records WHERE kind IN ('project', 'feature')
            GROUP BY book, id ORDER BY book, id`,
    format: 'JSONEachRow',
  });
  return (await result.json<{ book: string; id: string; v: [string, string] }>()).map((r) => ({ book: r.book, id: r.id, kind: r.v[0], body: JSON.parse(r.v[1]) }));
}

/** Every book, with its title, from the books' own project records. */
export async function books(): Promise<{ book: string; title: string }[]> {
  const result = await client.query({
    query: `SELECT book, JSONExtractString(argMax(body, at), 'title') AS title FROM records
            WHERE kind = 'project' AND id = 'project' GROUP BY book ORDER BY book`,
    format: 'JSONEachRow',
  });
  return (await result.json<{ book: string; title: string }>()).map((row) => ({ book: row.book, title: row.title || row.book }));
}

/** Adds records in one insert, so a change that spans two records is never half written. */
export async function appendAll(records: BookRecord[]): Promise<void> {
  if (!records.length) return;
  await client.insert({
    table: 'records',
    values: records.map((record) => ({ ...record, at: toClickhouseTime(record.at), body: JSON.stringify(record.body) })),
    format: 'JSONEachRow',
  });
}
