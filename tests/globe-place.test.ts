import { describe, expect, it } from 'vitest';
import { clear, freeSpot, glassRadius, placeBuildings, sideOf, treesFor, turnOf } from '../web/src/globe/place.ts';
import type { TileBuilding } from '@khelias/geo/state/types';
import { house } from '@khelias/geo/house/fixture';

const small = (over: Partial<TileBuilding>) => house({ etak: '999002', size: [4, 3, 4], ...over });

describe('the place under the glass', () => {
  it('gives a small house the smallest glass and a long block one that holds it', () => {
    expect(glassRadius(house())).toBe(14);
    expect(glassRadius(house({ size: [120, 21, 25] }))).toBeGreaterThan(80);
  });

  it('puts north behind and east to the right of an unturned building', () => {
    const [, north] = placeBuildings(house(), [small({ y: 6500261 })], 17);
    expect([north?.x, north?.z]).toEqual([0, -11]);
    const [, east] = placeBuildings(house(), [small({ x: 500261 })], 17);
    expect(east?.x).toBeCloseTo(11);
    expect(east?.z).toBeCloseTo(0);
  });

  it('turns the neighbours with the chosen building, and its long side to the viewer', () => {
    const turned = house({ northDeg: 30 });
    const [main, n] = placeBuildings(turned, [small({ x: 500261, northDeg: 30 })], 17);
    expect(main?.turn).toBeCloseTo(0);
    expect(n?.turn).toBeCloseTo(0);
    // east of a house turned 30 degrees anticlockwise is to its right and towards the viewer
    expect(n?.x).toBeCloseTo(11 * Math.cos(Math.PI / 6));
    expect(n?.z).toBeCloseTo(11 * Math.sin(Math.PI / 6));
    expect(placeBuildings(house({ size: [8, 6.2, 12] }), [], 17)[0]?.turn).toBeCloseTo(-Math.PI / 2);
  });

  it('leaves out a neighbour that would touch the glass, and the building itself', () => {
    expect(placeBuildings(house(), [house(), small({ x: 500265.5 })], 17)).toHaveLength(1);
  });
});

describe('the side in front', () => {
  const back = { x: 0, y: 0, z: -4, nx: 0, nz: -1 };
  const gable = { x: 6, y: 0, z: 1, nx: 1, nz: 0 };

  it('is the front door\'s, a short one too, once a link says which one it is', () => {
    expect(turnOf(house(), gable, 90)).toBe(90);
    expect(turnOf(house(), back, 0)).toBe(180);
    // the door goes before the bearing
    expect(turnOf(house(), back, 90)).toBe(180);
    expect(turnOf(house({ northDeg: 30 }), null, 240)).toBe(270);
  });

  it('is as it was for a link from before there was one', () => {
    for (const door of [null, gable, back]) expect(turnOf(house(), door, undefined)).toBe(sideOf(house(), door));
  });
});

describe('two shapes of the same ground', () => {
  it('leaves out the row that the chosen section is a part of, but not the section next door', () => {
    const row = house({ etak: '999003', x: 500260, size: [24, 5, 8] });
    expect(placeBuildings(house({ size: [4, 6, 8] }), [row], 30)).toHaveLength(1);
    expect(placeBuildings(house(), [house({ etak: '999004', x: 500262 })], 30)).toHaveLength(2);
  });
});

describe('invented trees', () => {
  const placed = placeBuildings(house(), [small({ y: 6500261 })], 17);
  const trees = treesFor(placed, 17);

  it('stand outside every building and are the same every time', () => {
    expect(trees.length).toBeGreaterThan(3);
    for (const t of trees) {
      for (const p of placed) {
        const [w, , d] = p.building.size;
        expect(Math.abs(t.x - p.x) > w / 2 || Math.abs(t.z - p.z) > d / 2).toBe(true);
      }
    }
    expect(treesFor(placed, 17)).toEqual(trees);
  });

  it('leave the steps of the other doors free, but not the whole way to the glass', () => {
    const others = [{ x: -6, z: 0, nx: -1, nz: 0 }];
    const door = { x: 0, z: 4, nx: 0, nz: 1, others };
    for (const t of treesFor(placed, 17, door)) expect(t.x > -6 || t.x < -9 || Math.abs(t.z) > 0.8).toBe(true);
    expect([clear(placed, door, -7.5, 0, 0.5), clear(placed, door, -7.5, 3, 0.5), clear(placed, door, -10, 0, 0.5)]).toEqual([false, true, true]);
  });

  it('leave the path to the door free, and so does the snowman', () => {
    const door = { x: 0, z: 4, nx: 0, nz: 1 };
    const yard = freeSpot(placed, 17, door);
    expect(yard).not.toBeNull();
    for (const t of [...treesFor(placed, 17, door), ...(yard ? [yard] : [])]) expect(t.z < 4 || Math.abs(t.x) > 1.5).toBe(true);
  });
});
