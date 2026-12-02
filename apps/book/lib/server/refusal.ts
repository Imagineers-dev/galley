// Why the editor's last change was refused, carried to the page it returns to. The reason travels in a short-lived
// cookie the page matches by a one-time mark, never in the address, so no link can put words of its own on the page.
import { randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';

/** Keeps the reason under `name` and answers the mark the page is sent back with. */
export async function keepRefusal(name: string, reason: string): Promise<string> {
  const mark = randomBytes(8).toString('hex');
  (await cookies()).set(name, `${mark}|${reason}`, { httpOnly: true, sameSite: 'strict', path: '/', maxAge: 120 });
  return mark;
}

/** The reason kept under `name`, when the page was sent here with its mark. */
export async function refusalOf(name: string, mark: string | undefined): Promise<string | undefined> {
  const value = (await cookies()).get(name)?.value ?? '';
  return mark && /^[0-9a-f]{16}$/.test(mark) && value.startsWith(`${mark}|`) ? value.slice(mark.length + 1) : undefined;
}
