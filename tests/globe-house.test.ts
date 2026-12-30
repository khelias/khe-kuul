import { describe, expect, it } from 'vitest';
import {
  alongEaves, chimneyOf, cornersOf, doorOf, eavesOf, nines, overhang, roofEdges, storeyOf, wallsOf, windowKind, windowsOf, USUAL,
} from '@khelias/geo/house/shape';
import { NO_FACTS, readAreas, readFacts } from '@khelias/geo/house/register';
import { house } from '@khelias/geo/house/fixture';

const walls = wallsOf(house());

describe('the walls of a 12 x 8 m house', () => {
  it('are four, with the eaves at their ends', () => {
    expect(walls).toHaveLength(4);
    expect(eavesOf(walls)).toBeCloseTo(3.2);
  });

  it('take the register\'s storeys, within what a storey can be', () => {
    expect(storeyOf(3.2, null)).toBe(2.9);
    expect(storeyOf(16, 4)).toBe(4);
    expect(storeyOf(5, 1)).toBe(3.1);
    expect(storeyOf(6, 4)).toBe(2.6);
  });
});

describe('a wall in the state\'s data', () => {
  // two triangles of a wall at x = -6 that looks along -x, where the angle jumps from pi to -pi
  const west = (jog: number) => [-6, 0, -4, -6, 0, 4, -6 + jog, 3.2, 4, -6, 0, -4, -6 + jog, 3.2, 4, -6, 3.2, -4];

  it('stays one however its triangles are wound and a centimetre off', () => {
    for (const jog of [0, 0.01, -0.01]) {
      const v = west(jog);
      for (const from of [0, 3, 6]) {
        const wound = [...v.slice(from, 9), ...v.slice(0, from), ...v.slice(9)];
        const [wall, ...rest] = wallsOf({ walls: wound });
        expect(rest).toHaveLength(0);
        expect(wall && windowsOf(house(), [wall], 2.9, [])).toHaveLength(2);
      }
    }
  });

  it('is two where it steps by ten centimetres, each with its windows on it', () => {
    const at = (z: number, x: number) => [x, 0, z, x + 6, 0, z, x + 6, 3.2, z, x, 0, z, x + 6, 3.2, z, x, 3.2, z];
    const stepped = wallsOf({ walls: [...at(4, -6), ...at(4.1, 0)] });
    expect(stepped).toHaveLength(2);
    for (const w of windowsOf(house(), stepped, 2.9, [])) expect(w.z).toBeCloseTo(w.x < 0 ? 4 : 4.1);
  });
});

describe('the front door', () => {
  const face = (nx: number, nz: number, a: [number, number], b: [number, number]) => {
    const [p, q] = nx * (b[1] - a[1]) - nz * (b[0] - a[0]) < 0 ? [a, b] : [b, a];
    return [p[0], 0, p[1], q[0], 0, q[1], q[0], 3, q[1], p[0], 0, p[1], q[0], 3, q[1], p[0], 3, p[1]];
  };
  // a house 12 m long with a porch 3 m wide on its north side
  const porch = wallsOf({ walls: [
    ...face(0, 1, [-6, 4], [6, 4]), ...face(1, 0, [6, 4], [6, -4]), ...face(-1, 0, [-6, 4], [-6, -4]),
    ...face(0, -1, [-6, -4], [-1, -4]), ...face(0, -1, [2, -4], [6, -4]), ...face(0, -1, [-1, -6], [2, -6]),
  ] });

  it('is in the porch, when one may look for it all round the house', () => {
    expect(doorOf(porch, 0.6, 0.8)).toMatchObject({ z: -6, nz: -1 });
    expect(doorOf(porch, 0.6, -0.8)).toMatchObject({ z: -6 });
  });

  it('fits in a porch hardly wider than itself', () => {
    const narrow = wallsOf({ walls: [...face(0, 1, [-6, 4], [6, 4]), ...face(0, 1, [-1, 6], [0.8, 6])] });
    expect(doorOf(narrow, 0.6, 0.8)).toMatchObject({ z: 6 });
  });
});

describe('a dormer', () => {
  it('has its windows by the roof it stands on, not by the storeys below', () => {
    const front = [0, 4.1, 3, 5, 4.1, 3, 5, 6.7, 3, 0, 4.1, 3, 5, 6.7, 3, 0, 6.7, 3];
    const spots = windowsOf(house({ roofs: [] }), wallsOf({ walls: front }), 2.9, []);
    expect(spots).toHaveLength(1);
    expect(spots[0]).toMatchObject({ ground: false });
    expect(spots[0]?.y).toBeGreaterThan(5);
  });
});

describe('invented windows', () => {
  const spots = windowsOf(house(), walls, 2.9, []);

  it('stand on all four walls, facing out', () => {
    expect(new Set(spots.map((w) => `${String(Math.round(w.nx))}/${String(Math.round(w.nz))}`))).toEqual(
      new Set(['0/1', '0/-1', '1/0', '-1/0']),
    );
    for (const w of spots) expect(w.x * w.nx + w.z * w.nz).toBeCloseTo(Math.abs(w.nx) > 0.5 ? 6 : 4);
  });

  it('never reach over an eave or a gable slope', () => {
    for (const w of spots) {
      const roof = Math.abs(w.nx) > 0.5 ? 6.2 - (Math.abs(w.z) + 0.525) * 0.75 : 3.2;
      expect(w.y + 0.675).toBeLessThan(roof);
    }
  });

  it('are the same every time, and leave room for the door', () => {
    expect(windowsOf(house(), walls, 2.9, [])).toEqual(spots);
    const door = doorOf(walls, 0, 1);
    expect(door).toMatchObject({ z: 4, nz: 1 });
    expect(door?.x).toBeCloseTo(0);
    const others = windowsOf(house(), walls, 2.9, door ? [door] : []).filter((w) => w.nz > 0.5);
    expect(others.length).toBeGreaterThan(0);
    for (const w of others) expect(Math.abs(w.x)).toBeGreaterThan(1.4);
  });

  it('are not where a slope of the roof stands in front of them', () => {
    // a slope that rises past the front wall's middle, as beside a dormer
    const slope = [-6, 0.5, 4, 0, 0.5, 4, 0, 3, 6, -6, 0.5, 4, 0, 3, 6, -6, 3, 6];
    const left = windowsOf({ ...house(), roofs: [...house().roofs, ...slope] }, walls, 2.9, []);
    expect(spots.some((w) => w.nz > 0.5 && w.x < -1)).toBe(true);
    expect(left.some((w) => w.nz > 0.5 && w.x < -1)).toBe(false);
    expect(left.filter((w) => w.nz < 0.5 || w.x > 1)).toEqual(spots.filter((w) => w.nz < 0.5 || w.x > 1));
  });

  it('are of the kind the house\'s time used, fewer where they are wide', () => {
    expect(windowKind(null)).toBe(USUAL);
    expect(windowKind(1955)).toBe(USUAL);
    expect(windowKind(1930).rails).toHaveLength(2);
    expect(windowKind(2010).posts).toHaveLength(0);
    const wide = windowsOf(house(), walls, 2.9, [], windowKind(1975));
    expect(wide.length).toBeGreaterThan(0);
    expect(wide.length).toBeLessThan(spots.length);
  });
});

describe('the roof', () => {
  it('has the eaves and gables as outer edges, not the ridge or the seams', () => {
    const edges = roofEdges(house().roofs);
    expect(edges).toHaveLength(6);
    expect(alongEaves(edges, 1)).toHaveLength(24);
  });

  it('reaches out over the walls on every side, on in its slope, and not over the ridge', () => {
    const { roofs } = house();
    const { tris, edges } = overhang(roofs, roofEdges(roofs), 0.5);
    expect(edges).toHaveLength(6);
    const xs = tris.filter((_, i) => i % 3 === 0);
    const ys = tris.filter((_, i) => i % 3 === 1);
    const zs = tris.filter((_, i) => i % 3 === 2);
    expect([Math.min(...xs), Math.max(...xs)]).toEqual([-6.5, 6.5]);
    // half a metre along a slope of 3 in 4
    expect(Math.max(...zs)).toBeCloseTo(4.4);
    expect(Math.min(...ys)).toBeCloseTo(2.9);
    expect(Math.max(...ys)).toBeCloseTo(6.2);
  });

  it('hangs nothing at a ridge whose two sides the data leaves apart', () => {
    const { roofs } = house();
    for (const gap of [0.3, 0.6, 0.8]) {
      // the slope towards the viewer moves off by the gap
      const apart = nines(roofs).flatMap((t) => (Math.max(t[2], t[5], t[8]) > 0.1 ? t.map((v, i) => (i % 3 === 2 ? v + gap : v)) : t));
      const { edges } = overhang(apart, roofEdges(apart), 0.05);
      expect(edges.filter((e) => e[1] > 5.9 && e[4] > 5.9)).toHaveLength(0);
      expect(edges).toHaveLength(6);
    }
  });

  it('hangs nothing over a step inside the roof', () => {
    const low = [-6, 3, -4, 6, 3, -4, 6, 3, 4, -6, 3, -4, 6, 3, 4, -6, 3, 4];
    const high = [-1, 5, -1, 1, 5, -1, 1, 5, 1, -1, 5, -1, 1, 5, 1, -1, 5, 1];
    const steps = [...low, ...high];
    expect(overhang(steps, roofEdges(steps), 0.4).edges).toHaveLength(4);
  });

  it('gets a chimney at the ridge, but not where heat comes from the town or on a tall block', () => {
    expect(chimneyOf(house(), NO_FACTS)?.[1]).toBeCloseTo(6.2);
    expect(chimneyOf(house(), { ...NO_FACTS, townHeat: true })).toBeNull();
    expect(chimneyOf(house({ h: 21 }), NO_FACTS)).toBeNull();
  });

  it('has a corner board at both ends of each wall', () => {
    expect(cornersOf(walls)).toHaveLength(8);
    for (const c of cornersOf(walls)) expect(c.height).toBeCloseTo(3.2);
  });
});

describe('the building register', () => {
  const said = (...pairs: [string, string][]) =>
    readFacts({
      ehitis: {
        ehitisePohiandmed: { maxKorrusteArv: '1' },
        ehitiseTehnilisedNaitajad: { tehnilineNaitaja: pairs.map(([klNimetus, nimetus]) => ({ klNimetus, nimetus })) },
      },
    });

  it('tells the finish, the reed roof and the town\'s heat', () => {
    expect(said(['Välisseina välisviimistluse materjal', 'puit'], ['Katusekatte materjal', 'roog/põhk'])).toEqual({
      finish: 'wood', thatch: true, cover: null, floors: 1, year: null, townHeat: false,
    });
    expect(said(['Välisseina välisviimistluse materjal', 'keraamiline tellis'], ['Soojusallikas', 'kaugküte'])).toMatchObject({
      finish: 'brick', townHeat: true,
    });
  });

  it('tells the areas, and takes a nought for silence', () => {
    const areas = readAreas({ ehitis: {
      ehitiseAndmed: { esmaneKasutus: '2008' },
      ehitisePohiandmed: { maxKorrusteArv: 1, maaalusteKorrusteArv: '0', ehitisalunePind: '120.5', suletud_netopind: '' },
    } });
    expect(areas).toEqual({ base: 120.5, net: null, floors: 1, cellars: null, year: 2008 });
    expect(readAreas(null)).toEqual({ base: null, net: null, floors: null, cellars: null, year: null });
  });

  it('tells the year of first use', () => {
    expect(readFacts({ ehitis: { ehitiseAndmed: { esmaneKasutus: '1938' } } }).year).toBe(1938);
  });

  it('says nothing where it has nothing', () => {
    expect(said(['Välisseina välisviimistluse materjal', 'info puudub']).finish).toBeNull();
    expect(readFacts(null)).toEqual(NO_FACTS);
    expect(readFacts({})).toEqual(NO_FACTS);
  });
});
