import { describe, expect, it } from 'vitest';
import { GROUND_R, treesFor, placeBuildings, VIEW } from '../web/src/globe/place.ts';
import { mapUrl, pixels, readTrees, type Grown } from '../web/src/globe/trees.ts';
import { house } from '@khelias/geo/house/fixture';

const RADIUS = 14;
const SIDE = pixels(RADIUS);
const TALL = [255, 183, 89]; // 17 to 20 m
const LOW = [128, 172, 89]; // 2 to 6 m
/** A map with round crowns, each `[east, north, how wide, colour]` in metres from the middle. */
function map(...crowns: [number, number, number, number[]][]): number[] {
  const rgba: number[] = [];
  for (let row = 0; row < SIDE; row++) {
    for (let col = 0; col < SIDE; col++) {
      const [e, n] = [(col + 0.5 - SIDE / 2) / 2, (SIDE / 2 - row - 0.5) / 2];
      const [, , , colour = [255, 255, 255]] = crowns.find(([ce, cn, wide]) => Math.hypot(e - ce, n - cn) < wide / 2) ?? [];
      rgba.push(...colour, 255);
    }
  }
  return rgba;
}
const main = house();
const read = (...crowns: Parameters<typeof map>) => readTrees(map(...crowns), SIDE, main, [main]);

describe('the trees that stand round a house', () => {
  it('are asked for round it and a little to the south, where the map writes its name', () => {
    const [w, s, e, n] = (new URL(mapUrl(main, RADIUS)).searchParams.get('BBOX') ?? '').split(',').map(Number);
    expect([w, e, n]).toEqual([500250 - SIDE / 4, 500250 + SIDE / 4, 6500250 + SIDE / 4]);
    expect(s).toBe(6500250 - SIDE / 4 - 12);
    expect(SIDE / 4).toBeGreaterThanOrEqual(RADIUS * GROUND_R);
  });

  it('are where the map is high, as high as it says', () => {
    const [one, ...more] = read([9, 7, 4, TALL]);
    expect(more).toEqual([]);
    expect(Math.hypot((one?.east ?? 0) - 9, (one?.north ?? 0) - 7)).toBeLessThan(1);
    expect(one?.height).toBe(18.5);
    expect(read([9, 7, 4, TALL], [-9, 5, 4, LOW])).toHaveLength(2);
  });

  it('are not the house, nor a speck', () => {
    expect(read([0, 0, 8, LOW])).toEqual([]);
    expect(read([9, 7, 0.9, LOW])).toEqual([]);
    expect(readTrees(map(), SIDE, main, [main])).toEqual([]);
  });

  it('are fewer than would hide the house, in a forest', () => {
    const forest = read([0, 0, 60, TALL]);
    expect(forest.length).toBeGreaterThan(8);
    expect(forest.length).toBeLessThanOrEqual(26);
  });

  it('stand in the globe where they stand outside, but not before the house, and inside the glass', () => {
    const placed = placeBuildings(main, [], RADIUS);
    // north is behind the house, south is where the viewer is
    const behind: Grown = { east: 3, north: 9, height: 18 };
    const before: Grown = { east: -2, north: -9, height: 18 };
    const trees = treesFor(placed, RADIUS, null, [behind, before]);
    expect(trees[0]).toMatchObject({ x: 3, z: -9 });
    expect(trees[0]?.height).toBeLessThan(RADIUS);
    for (const t of trees) expect(Math.hypot(t.x, t.z) + t.height * 0.27).toBeLessThan(RADIUS);
    expect(trees.every((t) => t.z * Math.cos(VIEW) + t.x * Math.sin(VIEW) < RADIUS * 0.6)).toBe(true);
    expect(trees.some((t) => t.x === -2 && t.z === 9)).toBe(false);
  });

  it('are helped by a few invented ones where there are hardly any, and by none where there are enough', () => {
    const placed = placeBuildings(main, [], RADIUS);
    expect(treesFor(placed, RADIUS, null, [])).toHaveLength(4);
    const row = [-8, -5, -2, 1.5, 5].map((east) => ({ east, north: 9, height: 6 }));
    expect(treesFor(placed, RADIUS, null, row)).toHaveLength(5);
  });
});
