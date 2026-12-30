// What short links open (web/src/globe/short.ts), kept as the browser locked it, and the limits on what the public may write. It knows nothing of
// globes. The limits are here and not in the Worker's own file, which may export only what answers.
import { json } from './json.ts';

export interface Limit { limit(options: { key: string }): Promise<{ success: boolean }> }

/** The part of the D1 binding that is used here. */
export interface LockedDb {
  prepare(sql: string): { bind(...values: (string | number | Uint8Array)[]): {
    run(): Promise<{ meta: { changes: number } }>;
    first<T>(): Promise<T | null>;
  } };
}

/** The day in Estonia, as 2026-12-31. */
const day = (at: Date) => at.toLocaleDateString('sv-SE', { timeZone: 'Europe/Tallinn' });

/** The most of one step, and of locked texts, in a day. The account's free D1 writes are 100,000 a day, and its
 * other sites need theirs. Cloudflare's day ends in the middle of the Estonian night, so two of ours have to fit into one:
 * 2 × (17 steps × 2,500 + 2,000 × 2) is 93,000, and the trial site's 100 of each (MOST_A_DAY) 3,800 more. */
export const MOST_STEPS = 2500;
export const MOST_LOCKED = 2000;
/** One more of `step` today, unless there are `most` already. */
export async function add(db: LockedDb, step: string, most: number, now: Date): Promise<boolean> {
  const { meta } = await db.prepare('INSERT INTO counts (day, step, n) VALUES (?1, ?2, 1) ON CONFLICT (day, step) DO UPDATE SET n = n + 1 WHERE n < ?3').bind(day(now), step, most).run();
  return meta.changes > 0;
}

/** Other sites' pages cannot write; a program can. */
export const fromHere = (request: Request) => request.headers.get('Origin') === new URL(request.url).origin;
/** Whether the caller is under the limit: one that fails keeps nobody out, the day's own is behind it. */
export async function allowed(limit: Limit | undefined, request: Request): Promise<boolean> {
  try {
    return !limit || (await limit.limit({ key: request.headers.get('CF-Connecting-IP') ?? 'unknown' })).success;
  } catch {
    return true;
  }
}

/** The longest link there is, locked, is 3 KB. */
export const MOST_BYTES = 4096;
/** An iv, a tag and one letter. */
const LEAST_BYTES = 29;
/** What a short link opens. It is kept once and never changed: who has a link must not be able to put another house behind it. */
export async function locked(request: Request, id: string, db: LockedDb | undefined, limit: Limit | undefined, now: Date, most = MOST_LOCKED): Promise<Response> {
  const { method } = request;
  if (method !== 'GET' && method !== 'PUT') return json({ error: 'method not allowed' }, 405);
  if (method === 'PUT') {
    if (!fromHere(request)) return json({ error: 'not from here' }, 403);
    if (!(await allowed(limit, request))) return json({ error: 'too many' }, 429);
    if (Number(request.headers.get('Content-Length') ?? 0) > MOST_BYTES) return json({ error: 'too large' }, 413);
  }
  try {
    if (!db) throw new Error('no database');
    if (method === 'GET') {
      const row = await db.prepare('SELECT data FROM locked WHERE id = ?1').bind(id).first<{ data: ArrayLike<number> }>();
      // an empty one was deleted, and keeps its place: whoever has the link must not put another behind it (scripts/delete.mjs)
      if (!row || row.data.length === 0) return json({ error: 'not found' }, 404);
      return new Response(new Uint8Array(row.data), { headers: { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store' } });
    }
    const data = new Uint8Array(await request.arrayBuffer());
    if (data.byteLength > MOST_BYTES) return json({ error: 'too large' }, 413);
    if (data.byteLength < LEAST_BYTES) return json({ error: 'too small' }, 400);
    // counted first: many at once cannot pass the day's limit between a look and a write
    if (!(await add(db, 'locked', most, now))) return json({ error: 'too many' }, 429);
    const { meta } = await db.prepare('INSERT INTO locked (id, data, day) VALUES (?1, ?2, ?3) ON CONFLICT (id) DO NOTHING').bind(id, data, day(now)).run();
    return meta.changes > 0 ? new Response(null, { status: 204 }) : json({ error: 'taken' }, 409);
  } catch {
    return json({ error: 'not now' }, 503);
  }
}
