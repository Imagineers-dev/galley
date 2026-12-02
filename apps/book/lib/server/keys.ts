// Who is calling, for the routes and tools that take a key instead of the editor's sign-in. A key belongs to a
// repository ("repo:<name>"), an agent ("agent:<name>") or a recorder ("source:<name>"), names the books it may
// write, may start a book, and may sort meetings. What a key may do follows from its role.
import { type KeyRow, allKeys, appendKey, keyOf } from '../store/keys';
import { hashOf, newToken } from './secrets';

export type Caller = { who: string; books: string[]; mayStart: boolean; sorts?: boolean };

/**
 * What kind of caller a key is: a writer names the books it writes; a reader names none and reads every book; a sorter
 * reads only what waits to be sorted and each book's outline; a source is a recorder that sends meetings.
 */
export type Role = 'writer' | 'reader' | 'sorter' | 'source';

export const roleOf = (caller: Caller): Role =>
  caller.who.startsWith('source:') ? 'source' : caller.sorts ? 'sorter' : caller.books.length ? 'writer' : 'reader';

/** The caller a bearer token belongs to, or null for a missing, unknown or revoked key. */
export async function callerOf(token: string | undefined | null): Promise<Caller | null> {
  if (!token) return null;
  const key = await keyOf(hashOf(token));
  return key && !key.revoked ? { who: key.who, books: key.books, mayStart: key.mayStart, sorts: key.sorts } : null;
}

/** Only a writer writes, and only the books its key names. */
export const mayWrite = (caller: Caller, book: string) => roleOf(caller) === 'writer' && caller.books.includes(book);

/** A writer reads the books it may write; a reader reads every book; a sorter and a source read no book. */
export function mayRead(caller: Caller, book: string): boolean {
  const role = roleOf(caller);
  return role === 'reader' || (role === 'writer' && caller.books.includes(book));
}

/** Issues a key and returns its token, the only time it is seen. */
export async function issueKey(who: string, books: string[], mayStart: boolean, sorts = false): Promise<string> {
  const token = newToken();
  await appendKey({ hash: hashOf(token), who, books, mayStart, sorts, revoked: false });
  return token;
}

/** Revokes every live key of one caller. */
export async function revokeKeys(who: string): Promise<number> {
  const live = (await allKeys()).filter((k) => k.who === who && !k.revoked);
  for (const key of live) await appendKey({ ...key, revoked: true });
  return live.length;
}

export const listKeys = async (): Promise<Omit<KeyRow, 'hash'>[]> => (await allKeys()).map(({ hash: _, ...rest }) => rest);
