import { describe, expect, it } from 'vitest';
import { handle, type KuulEnv } from '../worker/src/kuul.ts';
import { STEPS } from '../web/src/globe/steps.ts';
import { MOST_BYTES, MOST_LOCKED, MOST_STEPS } from '../worker/src/locked.ts';
import { fetchTileBuildings } from '@khelias/geo/state/select';
import { kuulDb } from './kuul-db.ts';

const HERE = { Origin: 'https://kuul.khe.ee' };
const ID = 'a'.repeat(22);
const full = { limit: () => Promise.resolve({ success: false }) };

const ask = (path: string, init?: RequestInit) => handle(new Request(`https://kuul.khe.ee${path}`, init), {
  GEO3D: { get: (key) => Promise.resolve(key === 'v1/1000_13000.json.gz' ? { body: new Response('x').body } : null) },
});

describe("the snow globe's Worker", () => {
  it('gives the house shapes and nothing else', async () => {
    expect((await ask('/api/eelvaade/v1/1000_13000')).status).toBe(200);
    expect((await ask('/api/eelvaade/v1/1001_13000')).status).toBe(404);
    for (const path of ['/api/kink', '/api/checkout', '/api/tellimus?id=1', '/k/abc/', '/']) expect((await ask(path)).status, path).toBe(404);
    expect((await ask('/api/eelvaade/v1/1000_13000', { method: 'POST' })).status).toBe(405);
  });

  it('adds one to the day of a step it knows, for its own page only, and stops at the most of a day', async () => {
    const COUNTS = kuulDb();
    const add = (step: string, init: RequestInit = { method: 'POST', headers: HERE }, env: KuulEnv = { COUNTS }) =>
      handle(new Request(`https://kuul.khe.ee/api/n/${step}`, init), env, new Date('2026-12-31T22:30:00Z')).then((r) => r.status);
    const kept = () => COUNTS.sql.prepare('SELECT day, step, n FROM counts').all().map((row) => ({ ...row }));
    expect([await add('sent'), await add('sent')]).toEqual([204, 204]);
    // half past midnight in Estonia
    expect(kept()).toEqual([{ day: '2027-01-01', step: 'sent', n: 2 }]);
    expect([await add('maja'), await add('locked'), await add('sent', {}), await add('sent', { method: 'POST' }), await add('sent', { method: 'POST', headers: { Origin: 'https://example.com' } })]).toEqual([404, 404, 405, 403, 403]);
    expect(await add('sent', undefined, {})).toBe(503);
    expect(await add('sent', undefined, { COUNTS, COUNT_LIMIT: full })).toBe(429);
    COUNTS.sql.prepare('UPDATE counts SET n = ?').run(MOST_STEPS);
    expect([await add('sent'), await add('visited')]).toEqual([429, 204]);
    expect(kept()).toMatchObject([{ step: 'sent', n: MOST_STEPS }, { step: 'visited', n: 1 }]);
  });

  it('stays under the free writes of a day at its most, two of our days in one of theirs, with the trial site', () => {
    const most = (steps: number, texts: number) => 2 * (STEPS.length * steps + texts * 2);
    expect(most(MOST_STEPS, MOST_LOCKED) + most(100, 100)).toBeLessThan(95_000);
  });

  it('keeps a locked text once, as it was given, and gives it back', async () => {
    const COUNTS = kuulDb();
    const data = new Uint8Array(40).map((_, i) => i * 6);
    const put = (body: Uint8Array<ArrayBuffer> | undefined = data, { id = ID, headers = HERE, env = {} }: { id?: string; headers?: Record<string, string>; env?: KuulEnv } = {}) =>
      handle(new Request(`https://kuul.khe.ee/api/l/${id}`, { method: 'PUT', body, headers }), { COUNTS, ...env }, new Date('2026-12-31T22:30:00Z')).then((r) => r.status);
    const get = (id = ID, env: KuulEnv = { COUNTS }) => handle(new Request(`https://kuul.khe.ee/api/l/${id}`), env);
    expect((await get()).status).toBe(404);
    expect(await put()).toBe(204);
    const answer = await get();
    expect([answer.status, answer.headers.get('Content-Type'), answer.headers.get('X-Content-Type-Options')]).toEqual([200, 'application/octet-stream', 'nosniff']);
    expect(new Uint8Array(await answer.arrayBuffer())).toEqual(data);
    // another text cannot take its place
    expect(await put(new Uint8Array(40))).toBe(409);
    expect(new Uint8Array(await (await get()).arrayBuffer())).toEqual(data);

    const other = 'b'.repeat(22);
    expect(await put(data, { id: other, headers: {} })).toBe(403);
    expect(await put(data, { id: other, headers: { Origin: 'https://example.com' } })).toBe(403);
    expect(await put(new Uint8Array(MOST_BYTES + 1), { id: other })).toBe(413);
    expect(await put(data, { id: other, headers: { ...HERE, 'Content-Length': String(MOST_BYTES + 1) } })).toBe(413);
    expect(await put(new Uint8Array(28), { id: other })).toBe(400);
    expect(await put(data, { id: other, env: { LOCK_LIMIT: full } })).toBe(429);
    expect(await put(data, { id: 'b'.repeat(21) })).toBe(404);
    expect(await put(data, { id: `${'b'.repeat(21)}'` })).toBe(404);
    expect((await ask(`/api/l/${other}`, { method: 'DELETE' })).status).toBe(405);
    expect((await get(ID, {})).status).toBe(503);
    expect((await get(other)).status).toBe(404);

    // one that was deleted is gone at once, also from the browsers that had it, and its link stays empty
    expect(answer.headers.get('Cache-Control')).toBe('no-store');
    COUNTS.sql.prepare("UPDATE locked SET data = X'' WHERE id = ?").run(ID);
    expect((await get()).status).toBe(404);
    expect(await put()).toBe(409);
    expect((await get()).status).toBe(404);

    // a limiter that is broken keeps nobody out
    expect(await put(data, { id: other, env: { LOCK_LIMIT: { limit: () => Promise.reject(new Error('down')) } } })).toBe(204);
    COUNTS.sql.prepare("UPDATE counts SET n = ? WHERE step = 'locked'").run(MOST_LOCKED);
    expect(await put(data, { id: 'c'.repeat(22) })).toBe(429);
    expect(COUNTS.sql.prepare('SELECT count(*) AS n FROM locked').get()).toEqual({ n: 2 });
  });

  it('stops earlier where a smaller most of a day is set, as on the trial site', async () => {
    const env = { COUNTS: kuulDb(), MOST_A_DAY: '1' };
    const send = (path: string, init: RequestInit) => handle(new Request(`https://kuul.khe.ee${path}`, { headers: HERE, ...init }), env).then((r) => r.status);
    const lock = (id: string) => send(`/api/l/${id.repeat(22)}`, { method: 'PUT', body: new Uint8Array(40) });
    expect([await send('/api/n/sent', { method: 'POST' }), await send('/api/n/sent', { method: 'POST' })]).toEqual([204, 429]);
    expect([await lock('a'), await lock('b')]).toEqual([204, 429]);
  });

  it('puts the safety headers on every answer', async () => {
    for (const path of ['/api/eelvaade/v1/1000_13000', '/api/eelvaade/v1/1001_13000', '/api/x']) {
      const { headers } = await ask(path);
      expect([headers.get('X-Content-Type-Options'), headers.get('Content-Security-Policy')], path).toEqual(['nosniff', "default-src 'none'; frame-ancestors 'none'"]);
    }
  });
});

describe('the tiles as the page asks for them', () => {
  const by = (status: number, body = '{}') => fetchTileBuildings({ x: 500250, y: 6500250 }, () => Promise.resolve(new Response(body, { status })));

  it('tells a place without buildings from an answer that did not come', async () => {
    expect(await by(404)).toEqual({ buildings: [], beside: [], whole: true });
    expect(await by(200, '{"buildings":[]}')).toEqual({ buildings: [], beside: [], whole: true });
    for (const status of [429, 500, 503]) expect(await by(status), String(status)).toEqual({ buildings: [], beside: [], whole: false });
    expect(await fetchTileBuildings({ x: 500250, y: 6500250 }, () => Promise.reject(new Error('gone')))).toEqual({ buildings: [], beside: [], whole: false });
  });

  it('keeps the house that came when the tile beside it did not', async () => {
    const { buildings, whole } = await fetchTileBuildings({ x: 500010, y: 6500250 }, (url) =>
      Promise.resolve(typeof url === 'string' && url.endsWith('/1000_13000') ? new Response('{"buildings":[{"ehr":"1"}]}') : new Response('', { status: 503 })));
    expect([buildings.map((b) => b.ehr), whole]).toEqual([['1'], false]);
  });
});
