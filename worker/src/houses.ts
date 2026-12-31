// The buildings that were made by hand, by the name that a link has for them (docs/decisions/002). Only scripts/house.mjs writes them.
import { json } from './json.ts';
import type { LockedDb } from './locked.ts';

export async function house(request: Request, name: string, db: LockedDb | undefined): Promise<Response> {
  if (request.method !== 'GET') return json({ error: 'method not allowed' }, 405);
  try {
    if (!db) throw new Error('no database');
    const row = await db.prepare('SELECT data FROM houses WHERE name = ?1').bind(name).first<{ data: string }>();
    // an empty one was deleted, and its name stays taken
    if (!row?.data) return json({ error: 'not found' }, 404);
    // one that we put right reaches who has its link within the hour
    return new Response(row.data, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=3600' } });
  } catch {
    return json({ error: 'not now' }, 503);
  }
}
