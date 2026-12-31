import { describe, expect, it } from 'vitest';
import { bare } from '../web/src/globe/link.ts';
import { cutOff, idOf, isShort, lengthen, lock, shorten, unlock } from '../web/src/globe/short.ts';
import { handle } from '../worker/src/kuul.ts';
import { MOST_BYTES } from '../worker/src/locked.ts';
import { kuulDb } from './kuul-db.ts';

const LINK = '#16dRxADagxfdHosOGn1WzshWq-784YBMxToQ7MbHZIB9';
/** As long as a link can be: the packed house, a dash and the longest tail. */
const LONGEST = `#${'z'.repeat(900)}-${'z'.repeat(2000)}`;
const signal = new AbortController().signal;

/** The page's fetch, answered by the real Worker on a database in memory. */
function site() {
  const db = kuulDb();
  const asks: string[] = [];
  const fetchFn = ((path: string, init: RequestInit = {}) => {
    asks.push(path);
    return handle(new Request(`https://kuul.khe.ee${path}`, { ...init, headers: { Origin: 'https://kuul.khe.ee' } }), { COUNTS: db });
  }) as typeof fetch;
  return { db, asks, fetchFn };
}

describe('a short link', () => {
  it('is one short line, and gives the text back', async () => {
    const { short, data } = await lock(LINK);
    expect(short).toMatch(/^1-[0-9A-Za-z]{22}$/);
    expect(isShort(short)).toBe(true);
    expect(isShort(bare(LINK))).toBe(false);
    expect(await unlock(short, data)).toBe(LINK);
  });

  it('has room for the longest link there is', async () => {
    const { short, data } = await lock(LONGEST);
    expect(data.byteLength).toBeLessThanOrEqual(MOST_BYTES);
    expect(await unlock(short, data)).toBe(LONGEST);
  });

  it('is as long when its key begins with noughts or is the largest', async () => {
    for (const key of [new Uint8Array(16), new Uint8Array(16).fill(255), new Uint8Array([0, 0, 0, ...new Uint8Array(13).fill(7)])]) {
      const { short, data } = await lock(LINK, key);
      expect(short).toHaveLength(24);
      expect(await unlock(short, data)).toBe(LINK);
    }
  });

  it('opens nothing when it, its name or what was kept is not what it was', async () => {
    const [one, two] = [await lock(LINK), await lock(LINK)];
    expect(one.id).not.toBe(two.id);
    expect(await unlock(two.short, one.data)).toBeNull();
    for (const i of [0, 12, one.data.length - 1]) {
      const changed = one.data.slice();
      changed[i] = (changed[i] ?? 0) ^ 1;
      expect(await unlock(one.short, changed), String(i)).toBeNull();
    }
    for (const bad of [one.short.slice(0, -1), `${one.short}a`, `1-${'z'.repeat(22)}`, '1-', LINK.slice(1), '']) expect(await idOf(bad), bad).toBeNull();
  });

  it('opens with what an app has put before or after it', async () => {
    const { short, id } = await lock(LINK);
    for (const sent of [`#${short}`, `%23${short}`, `#${short}?fbclid=IwAR0_x-y`, `#${short}.`, `#${short}%20Vaata%20seda`, `#${short} Vaata`, `#${short}%0AVaata`,
      `#${short}/?fbclid=a`, `#${short}%3Ffbclid%3Da`, `#${short}?utm-x=1`, `#${short}&quot;`, `#${short}#x`]) {
      expect(cutOff(bare(sent)), sent).toBe(short);
    }
    expect(await idOf(short)).toBe(id);
    // a letter more is a damaged link, and what deletes a globe takes no two links at once
    expect(await idOf(cutOff(`${short}a`))).toBeNull();
    expect(await idOf(bare(`#${short} #${(await lock(LINK)).short}`))).toBeNull();
  });
});

describe('a short link and the server', () => {
  it('is kept, and opened by whoever has it; the server has neither the text nor the key', async () => {
    const { db, asks, fetchFn } = site();
    const short = await shorten(LINK, fetchFn) ?? '';
    expect(await lengthen(short, signal, 1000, fetchFn)).toEqual({ text: LINK });
    const row = db.sql.prepare('SELECT * FROM locked').get() as { id: string; data: Uint8Array };
    const seen = [...asks, row.id, new TextDecoder('latin1').decode(row.data)].join(' ');
    for (const secret of [short.slice(2), LINK.slice(1)]) expect(seen).not.toContain(secret);
  });

  it('tells one that is not there from a server that does not answer', async () => {
    const { fetchFn } = site();
    const { short } = await lock(LINK);
    expect(await lengthen(short, signal, 1000, fetchFn)).toBe('gone');
    expect(await lengthen(short.slice(0, 9), signal, 1000, fetchFn)).toBe('gone');
    for (const down of [() => Promise.reject(new Error('gone')), () => Promise.resolve(new Response('', { status: 503 })), () => Promise.resolve(new Response('', { status: 429 }))]) {
      expect(await lengthen(short, signal, 1000, down)).toBe('down');
      expect(await shorten(LINK, down)).toBeNull();
    }
    expect(await lengthen(short, signal, 20, (_url, init) => new Promise((_done, fail) => { init?.signal?.addEventListener('abort', () => { fail(new Error('late')); }); }))).toBe('down');
  });
});
