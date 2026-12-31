import { describe, expect, it } from 'vitest';
import { faultsOf } from '../houses/fits.ts';
import { blueprint, name } from '../houses/mamma.ts';
import { shapeOf } from '../web/src/globe/handmade/blueprint.ts';
import { fetchHandmade } from '../web/src/globe/handmade/index.ts';
import { handle } from '../worker/src/kuul.ts';
import { drawnByHand } from './globe-drawn.ts';
import { kuulDb } from './kuul-db.ts';

const COUNTS = kuulDb();
COUNTS.sql.prepare('INSERT INTO houses (name, data, day) VALUES (?, ?, ?), (?, ?, ?), (?, ?, ?)').run('gone', '', '2026-12-31', 'mamma', JSON.stringify(blueprint), '2026-12-31', 'later', JSON.stringify({ ...blueprint, v: 2 }), '2026-12-31');
const ask = (path: string, init?: RequestInit, env = { COUNTS }) => handle(new Request(`https://kuul.khe.ee${path}`, init), env);
const signal = new AbortController().signal;
const find = (name: string, ask_: (path: string) => Promise<Response>) => fetchHandmade(name, signal, 1000, (path) => ask_(path as string));

describe('a building made by hand', () => {
  // people have links to it: a change in the snapshot is a change in what they were sent, so it is made only on purpose
  it('is drawn as it was sent', () => {
    expect({ name, radius: blueprint.radius, parts: drawnByHand(blueprint) }).toMatchSnapshot();
  });

  it('fits its glass, and what does not is told', () => {
    expect(faultsOf(blueprint)).toEqual([]);
    expect(faultsOf({ ...blueprint, radius: 40 })).toEqual(['a part that is too near the glass']);
    expect(faultsOf({ ...blueprint, radius: 30, bits: [], panes: [], mouth: [-21, 5, 10] })).toEqual(['a part that is too near the glass']);
    expect(faultsOf({ ...blueprint, radius: 400 })).toEqual(['a larger glass than an ordinary house of this size has']);
    expect(faultsOf({ ...blueprint, turn: NaN })).toEqual(['something that is not a number']);
    for (const ehr of ['12', 120560840 as unknown as string]) expect(faultsOf({ ...blueprint, ehr })).toEqual(['a number that the register does not have']);
    expect(faultsOf({ ...blueprint, blocks: [] })).toEqual(['no blocks']);
    expect(shapeOf(blueprint, 500250, 6500250).walls.length).toBe(blueprint.blocks.length * 72);
  });

  it('comes from the store as it was put there, to be read only', async () => {
    const answer = await ask('/api/maja/mamma');
    expect([answer.status, answer.headers.get('Content-Type'), answer.headers.get('X-Content-Type-Options')]).toEqual([200, 'application/json', 'nosniff']);
    expect(await answer.json()).toEqual(blueprint);
    expect((await ask('/api/maja/mamma', { method: 'PUT', body: '{}' })).status).toBe(405);
    expect((await ask('/api/maja/nobody')).status).toBe(404);
    expect((await ask("/api/maja/a'b")).status).toBe(404);
    expect((await handle(new Request('https://kuul.khe.ee/api/maja/mamma'), {})).status).toBe(503);
  });

  it('is told apart from one that is not there, and from a store that does not answer', async () => {
    expect(await find('mamma', ask)).toEqual(blueprint);
    expect(await find('nobody', ask)).toBe('none');
    // it was deleted
    expect(await find('gone', ask)).toBe('none');
    // of a form that this page cannot draw
    expect(await find('later', ask)).toBe('none');
    expect(await find('mamma', () => Promise.resolve(new Response(null, { status: 503 })))).toBeNull();
    expect(await find('mamma', () => Promise.reject(new TypeError('no network')))).toBeNull();
  });
});
