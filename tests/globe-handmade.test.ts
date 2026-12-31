import { describe, expect, it } from 'vitest';
import { faultsOf } from '../houses/fits.ts';
import * as brandenburg from '../houses/brandenburg.ts';
import { blueprint, name } from '../houses/mamma.ts';
import { shapeOf, wallsOf, type Block, type Blueprint } from '../web/src/globe/handmade/blueprint.ts';
import { fetchHandmade } from '../web/src/globe/handmade/index.ts';
import { handle } from '../worker/src/kuul.ts';
import { drawnByHand } from './globe-drawn.ts';
import { kuulDb } from './kuul-db.ts';

const COUNTS = kuulDb();
COUNTS.sql.prepare('INSERT INTO houses (name, data, day) VALUES (?, ?, ?), (?, ?, ?), (?, ?, ?)').run('gone', '', '2026-12-31', 'mamma', JSON.stringify(blueprint), '2026-12-31', 'later', JSON.stringify({ ...blueprint, v: 3 }), '2026-12-31');
const ask = (path: string, init?: RequestInit, env = { COUNTS }) => handle(new Request(`https://kuul.khe.ee${path}`, init), env);
const signal = new AbortController().signal;
const find = (name: string, ask_: (path: string) => Promise<Response>) => fetchHandmade(name, signal, 1000, (path) => ask_(path as string));

describe('a building made by hand', () => {
  // people have links to it: a change in the snapshot is a change in what they were sent, so it is made only on purpose
  it('is drawn as it was sent', () => {
    expect({ name, radius: blueprint.radius, parts: drawnByHand(blueprint) }).toMatchSnapshot();
  });

  it('of the second form is drawn as it was sent', () => {
    const { blueprint: gate, name: called } = brandenburg;
    expect({ name: called, radius: gate.radius, parts: drawnByHand(gate) }).toMatchSnapshot();
    expect(faultsOf(gate)).toEqual([]);
  });

  it('fits its glass, and what does not is told', () => {
    expect(faultsOf(blueprint)).toEqual([]);
    expect(faultsOf({ ...blueprint, radius: 40 })).toEqual(['a part that is too near the glass']);
    expect(faultsOf({ ...blueprint, radius: 30, bits: [], panes: [], mouth: [-21, 5, 10] })).toEqual(['a part that is too near the glass']);
    expect(faultsOf({ ...blueprint, radius: 400 })).toEqual(['a larger glass than an ordinary house of this size has']);
    expect(faultsOf({ ...blueprint, turn: NaN })).toEqual(['something that is not a number']);
    for (const ehr of ['12', 120560840 as unknown as string]) expect(faultsOf({ ...blueprint, ehr })).toEqual(['a number that the register does not have']);
    expect(faultsOf({ ...blueprint, what: 'chip' })).toEqual([]);
    expect(faultsOf({ ...blueprint, what: 'boat' as unknown as 'chip' })).toEqual(['something that the page has no words for']);
    expect(faultsOf({ ...blueprint, blocks: [] })).toEqual(['no blocks']);
    expect(shapeOf(blueprint, 500250, 6500250).walls.length).toBe(blueprint.blocks.length * 72);
  });

  it('may have a gable, a storey on another one and windows of its own kinds', () => {
    const [low, high]: Block[] = [
      { x: [0, 10], z: [0, 6], high: 3, color: '#ffffff', finish: 'limestone', covered: true },
      { x: [0, 10], z: [0, 6], low: 3, high: 5, color: '#aa0000', ridge: { along: 'x', high: 7 } },
    ];
    if (!low || !high) throw new Error('no blocks');
    const house: Blueprint = {
      v: 2, seed: 'x', middle: [5, 3], turn: 0, radius: 14, blocks: [low, high], pane: { width: 1, height: 1 },
      kinds: [{ width: 2, height: 3, posts: [0], rails: [], frame: '#c9782c' }],
      panes: [{ x: 2, y: 1.6, z: 6, nx: 0, nz: 1 }, { x: 6, y: 1.6, z: 6, nx: 0, nz: 1, kind: 0, lit: true }], bits: [], mouth: [5, 7, 3],
    };
    const ups = (at: readonly number[]) => [...new Set(at.filter((_, i) => i % 3 === 1))].sort((a, b) => a - b);
    expect(ups(wallsOf(house, low))).toEqual([0, 3]);
    expect(ups(wallsOf(house, high))).toEqual([3, 5, 7]);
    // only the upper one has a roof, and its two sides look up
    const { roofs, size } = shapeOf(house, 0, 0);
    expect([ups(roofs), size[1]]).toEqual([[5.1, 7.1], 7]);
    for (let i = 0; i < roofs.length; i += 9) {
      const [ax = 0, , az = 0, bx = 0, , bz = 0, cx = 0, , cz = 0] = roofs.slice(i, i + 9);
      expect((bz - az) * (cx - ax) - (bx - ax) * (cz - az)).toBeGreaterThan(0);
    }
    const parts = drawnByHand(house);
    // each window has the frame of its kind, and the second one a post
    expect([parts.filter((p) => p.startsWith('#1f2124 ')).length, parts.filter((p) => p.startsWith('#c9782c ')).length]).toEqual([1, 2]);
    expect(faultsOf(house)).toEqual([]);
    expect(faultsOf({ ...house, kinds: [] })).toEqual(['a window of a kind that is not there']);
    expect(faultsOf({ ...house, kinds: [{ width: NaN, height: 3, posts: [], rails: [], frame: '#c9782c' }] })).toEqual(['something that is not a number']);
    expect(faultsOf({ ...house, v: 1 })).toEqual(['parts of form 2 in one that says it is of form 1']);
    expect(faultsOf({ ...house, blocks: [{ ...low, finish: 'limstone' as 'limestone' }, high] })).toEqual(['a finish that is not there']);
    // the snowman and the car would stand in it
    expect([[5, 3, 4], [5, 5.5, 4]].map(([x = 0, z = 0, high = 0]) => faultsOf({ ...house, trees: [[x, z, high]] }))).toEqual([[], ['a fir that is not between the parts of the building']]);
  });

  it('may have a sign that comes on all at once', () => {
    const sign = { of: '#00ff00', size: [1, 1, 1], shines: true } as const;
    const parts = drawnByHand({ ...blueprint, v: 2, bits: [{ ...sign, at: [0, 5, 0] }, { ...sign, at: [1, 5, 0] }, { ...sign, at: [2, 5, 0], round: true }] }).filter((p) => p.startsWith('#00ff00 '));
    expect([parts.length, new Set(parts.map((p) => p.split(' ').at(-1))).size]).toEqual([3, 1]);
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
