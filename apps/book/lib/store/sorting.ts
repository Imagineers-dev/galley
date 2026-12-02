// The only code that reads or writes sorting's own table (migrations/0009_sorting.sql): what sorting keeps outside
// every book. Each row is the latest version of one (kind, id); taking one away writes it again as gone.
import { client, toClickhouseTime, toIso } from './client';

export type SortingKind = 'arrival' | 'rule' | 'example' | 'move' | 'placement' | 'cursor';

export type SortingRow<T> = { kind: SortingKind; id: string; body: T; at: string };

/** Where a waiting meeting's words are kept in the files table: never a book's name (book names cannot start with ~). */
export const ARRIVING_FILES = '~arriving';

async function put(kind: SortingKind, id: string, body: unknown, gone: boolean): Promise<void> {
  await client.insert({
    table: 'sorting',
    values: [{ kind, id, body: JSON.stringify(body ?? null), gone: gone ? 1 : 0, at: toClickhouseTime(new Date().toISOString()) }],
    format: 'JSONEachRow',
  });
}

/** Keeps one row, replacing its earlier version. */
export const keep = (kind: SortingKind, id: string, body: unknown) => put(kind, id, body, false);

/** Takes one row away. */
export const drop = (kind: SortingKind, id: string) => put(kind, id, null, true);

/** Every row of one kind as it stands now, newest first, without those taken away; the newest `limit` when given. */
export async function all<T>(kind: SortingKind, limit = 10_000): Promise<SortingRow<T>[]> {
  const result = await client.query({
    query: `SELECT id, argMax(tuple(body, gone), at) AS v, toString(max(at)) AS last FROM sorting
            WHERE kind = {kind:String} GROUP BY id HAVING v.2 = 0 ORDER BY last DESC LIMIT {limit:UInt32}`,
    query_params: { kind, limit },
    format: 'JSONEachRow',
  });
  const rows = await result.json<{ id: string; v: [string, number]; last: string }>();
  return rows.map((r) => ({ kind, id: r.id, body: JSON.parse(r.v[0]) as T, at: toIso(r.last) }));
}

/** One row as it stands now, or null when it was never kept or was taken away. */
export async function one<T>(kind: SortingKind, id: string): Promise<SortingRow<T> | null> {
  const result = await client.query({
    query: `SELECT argMax(tuple(body, gone), at) AS v, toString(max(at)) AS last FROM sorting
            WHERE kind = {kind:String} AND id = {id:String} GROUP BY id`,
    query_params: { kind, id },
    format: 'JSONEachRow',
  });
  const [row] = await result.json<{ v: [string, number]; last: string }>();
  return row && row.v[1] === 0 ? { kind, id, body: JSON.parse(row.v[0]) as T, at: toIso(row.last) } : null;
}
