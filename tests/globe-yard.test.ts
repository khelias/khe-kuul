import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readYard, spellYard, USUAL_YARD, type Yard } from '../web/src/globe/company.ts';
import { fromLink, toLink, type Kept } from '../web/src/globe/link.ts';
import { doorSpot, freeSpot, outOfTrees, placeBuildings } from '../web/src/globe/place.ts';
import { forget, globes, MOST_GLOBES, remember } from '../web/src/globe/shelf.ts';
import { NO_CHANGES } from '@khelias/geo/house/shape';
import { house } from '@khelias/geo/house/fixture';

describe('who and what is in the yard', () => {
  const full: Yard = { men: 3, dog: true, cat: true, car: true, sledge: true };
  const at: Kept = { code: '', x: 500250, y: 6500250, color: '#a8483a', facts: null, changes: { ...NO_CHANGES, style: { ...NO_CHANGES.style, frame: 0 } } };

  it('goes into a link and comes back, and the usual yard takes no room in it', () => {
    for (const yard of [full, { ...USUAL_YARD, men: 0 }, { ...USUAL_YARD, cat: true }]) {
      expect(readYard(spellYard(yard))).toEqual(yard);
      expect(fromLink(toLink({ ...at, yard, trees: true }, ['#a8483a']), ['#a8483a'])).toEqual({ ...at, yard, trees: true });
    }
    expect(toLink({ ...at, yard: USUAL_YARD }, ['#a8483a'])).toBe(toLink(at, ['#a8483a']));
    for (const odd of ['', '5', 'd', '11', '1 d', '<b>']) expect(readYard(odd), odd).toBeNull();
    expect(readYard('2dz')).toEqual({ ...USUAL_YARD, men: 2, dog: true });
  });

  it('keeps out of the trees', () => {
    const placed = placeBuildings(house(), [], 14);
    const open = freeSpot(placed, 14, null, [], 1.9);
    const trees = [{ x: open?.x ?? 0, z: (open?.z ?? 0) - 1, height: 9 }];
    const spot = freeSpot(placed, 14, null, [], 1.9, trees);
    expect(spot).not.toBeNull();
    expect(spot).not.toEqual(open);
    expect(spot && outOfTrees(trees, spot.x, spot.z, 1.9)).toBe(true);
  });

  it('finds room for all of it before an ordinary house, none in the way of the door', () => {
    const placed = placeBuildings(house(), [], 14);
    const door = { x: 0, z: 4, nx: 0, nz: 1 };
    const taken: { x: number; z: number; gap?: number }[] = [];
    for (const gap of [1.9, 0.8, 0.7, 1]) {
      const spot = (gap < 1.5 ? doorSpot(placed, 14, door, taken, gap) : null) ?? freeSpot(placed, 14, door, taken, gap);
      expect(spot, String(gap)).not.toBeNull();
      if (!spot) continue;
      expect(Math.abs(spot.x)).toBeGreaterThan(0.8);
      expect(taken.every((t) => Math.hypot(t.x - spot.x, t.z - spot.z) > gap + (t.gap ?? 1))).toBe(true);
      taken.push({ ...spot, gap });
    }
  });
});

describe('the globes made on this device', () => {
  let store: Record<string, string> = {};
  beforeEach(() => {
    store = {};
    vi.stubGlobal('localStorage', { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; } });
  });
  afterEach(() => { vi.unstubAllGlobals(); });
  const globe = (n: number, link = '#abc') => ({ house: String(n), label: `Männi tee ${String(n)}`, link });

  it('are kept with the last one first, each house once, and no more than there is room for', () => {
    for (let n = 1; n <= MOST_GLOBES + 2; n++) remember(globe(n));
    remember(globe(5, '#new'));
    expect(globes()).toHaveLength(MOST_GLOBES);
    expect(globes()[0]).toEqual(globe(5, '#new'));
    expect(globes().filter((g) => g.house === '5')).toHaveLength(1);
    forget('5');
    expect(globes().map((g) => g.house)).not.toContain('5');
  });

  it('are none when the browser keeps nothing or keeps something odd', () => {
    for (const odd of ['{', '{}', '[1,null,{"house":"1"}]', '[{"house":"1","label":"a","link":"javascript:1"}]']) {
      store.kuulid = odd;
      expect(globes(), odd).toEqual([]);
    }
    vi.stubGlobal('localStorage', undefined);
    expect(globes()).toEqual([]);
    expect(() => { remember(globe(1)); }).not.toThrow();
  });
});
