// A short link for any text: the browser locks the text and our server keeps it locked, under a name that is made from the
// key. The key is only in the link, after its #, so whoever keeps the text cannot read it. It knows nothing of globes.
import { fromDigits, toDigits } from './digits.ts';
import { inTime } from './intime.ts';

const KEY_BYTES = 16;
/** Letters and digits that hold 16 bytes, whatever they are. */
const WIDE = 22;
const IV_BYTES = 12;
/** What stands before the key: how it is locked. A long link never has one sign before its dash. */
const KIND = '1-';

function spell(bytes: Uint8Array): string {
  return toDigits(bytes.reduce((sum, byte) => sum * 256n + BigInt(byte), 0n)).padStart(WIDE, '0');
}
function read(text: string): Uint8Array<ArrayBuffer> | null {
  let n = fromDigits(text);
  const bytes = new Uint8Array(KEY_BYTES);
  for (let i = KEY_BYTES - 1; i >= 0; n /= 256n) bytes[i--] = Number(n % 256n);
  return n > 0n ? null : bytes;
}

/** Whether the part of a link after its # is a short one, also one that was cut on its way. */
export const isShort = (text: string): boolean => text.startsWith(KIND);

/** A whole short link and nothing that a chat or a sentence has put after it. The key's length is known and what it locks tells a wrong one, so
 * unlike a long link it may be cut anywhere. One that is not whole stays as it is. Only the page cuts: scripts/delete.mjs refuses two links at once. */
export const cutOff = (text: string): string => new RegExp(`^${KIND}[0-9A-Za-z]{${String(WIDE)}}(?![0-9A-Za-z])`).exec(text)?.[0] ?? text;

/** The record's name and the key that locks it, both from the key in the link; null when that is not a whole one. */
async function openers(short: string): Promise<{ id: string; lock: CryptoKey } | null> {
  const key = new RegExp(`^${KIND}([0-9A-Za-z]{${String(WIDE)}})$`).exec(short)?.[1];
  const bytes = key ? read(key) : null;
  if (!bytes) return null;
  const from = await crypto.subtle.importKey('raw', bytes, 'HKDF', false, ['deriveBits', 'deriveKey']);
  const way = (what: string) => ({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(), info: new TextEncoder().encode(`khe short link 1 ${what}`) });
  const [id, lock] = await Promise.all([
    crypto.subtle.deriveBits(way('id'), from, KEY_BYTES * 8),
    crypto.subtle.deriveKey(way('lock'), from, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']),
  ]);
  return { id: spell(new Uint8Array(id)), lock };
}

/** The name of a short link's record on the server; null when the link is not a whole one. */
export const idOf = async (short: string): Promise<string | null> => (await openers(short))?.id ?? null;

/** Locks a text with a new key. `short` is what goes into the link, the rest is for the server. */
export async function lock(text: string, key = crypto.getRandomValues(new Uint8Array(KEY_BYTES))): Promise<{ short: string; id: string; data: Uint8Array<ArrayBuffer> }> {
  const short = KIND + spell(key);
  const opener = await openers(short);
  if (!opener) throw new Error('short: no key');
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const locked = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, opener.lock, new TextEncoder().encode(text));
  const data = new Uint8Array(IV_BYTES + locked.byteLength);
  data.set(iv);
  data.set(new Uint8Array(locked), IV_BYTES);
  return { short, id: opener.id, data };
}

/** The text again; null when the key or what was kept is not what it was. */
export async function unlock(short: string, data: Uint8Array<ArrayBuffer>): Promise<string | null> {
  try {
    const opener = await openers(short);
    if (!opener) return null;
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: data.subarray(0, IV_BYTES) }, opener.lock, data.subarray(IV_BYTES)));
  } catch {
    return null;
  }
}

const SAVE_MS = 8000;
/** Keeps a text on the server; its short link, or null when it is not there. */
export async function shorten(text: string, fetchFn: typeof fetch = fetch): Promise<string | null> {
  try {
    const { short, id, data } = await lock(text);
    const answer = await fetchFn(`/api/l/${id}`, { method: 'PUT', body: data, signal: AbortSignal.timeout(SAVE_MS) });
    return answer.ok ? short : null;
  } catch {
    return null;
  }
}

/** The text behind a short link: `gone` when there is none for it or the link is not whole, `down` when the server does not say. */
export async function lengthen(short: string, signal: AbortSignal, ms: number, fetchFn: typeof fetch = fetch): Promise<{ text: string } | 'gone' | 'down'> {
  try {
    const id = await idOf(short);
    if (!id) return 'gone';
    return await inTime(signal, ms, async (inside) => {
      const answer = await fetchFn(`/api/l/${id}`, { signal: inside });
      if (answer.status === 404) return 'gone';
      if (!answer.ok) return 'down';
      const text = await unlock(short, new Uint8Array(await answer.arrayBuffer()));
      return text === null ? 'gone' : { text };
    });
  } catch {
    return 'down';
  }
}
