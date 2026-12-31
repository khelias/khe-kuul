import { describe, expect, it } from 'vitest';
import { toggleOpen } from '../web/src/globe/repair.ts';
import { lowParts } from '@khelias/geo/house/canopy';
import { withLowRoof } from '@khelias/geo/house/fixture';
import { doorAt, NO_CHANGES, wallsOf } from '@khelias/geo/house/shape';

const b = withLowRoof();
const low = lowParts(b);

describe('a touch on a part under a lower roof', () => {
  const spot = { x: 10, z: 1 };
  const doorOn = (x: number, z: number, nx: number, nz: number) => doorAt(wallsOf(b), { x, y: 0, z, nx, nz });
  const beside = { low, doors: [doorOn(10, 1, 1, 0)] };

  it('opens it with the door under it, and another closes it again', () => {
    const open = toggleOpen(beside, NO_CHANGES, spot);
    expect(open?.open).toHaveLength(1);
    expect(open?.door).toMatchObject({ x: 6, nx: 1 });
    // closed by hand is not the same as never said
    expect(open && toggleOpen(beside, open, spot)).toEqual({ ...NO_CHANGES, open: [] });
  });

  it('leaves a door that was put elsewhere', () => {
    // the second is on the house's front, right beside the part
    for (const x of [1, 5.7]) {
      const door = { x, y: 0, z: 4, nx: 0, nz: 1 };
      const open = toggleOpen(beside, { ...NO_CHANGES, door }, spot);
      expect(open?.door).toBe(door);
      expect(open && toggleOpen(beside, open, spot)?.door).toBe(door);
    }
  });

  it('moves a door that was only guessed, and puts it back when it is closed', () => {
    const guessed = { x: 5, y: 0, z: 4, nx: 0, nz: 1 };
    const changes = { ...NO_CHANGES, door: guessed };
    const open = toggleOpen(beside, changes, spot, guessed);
    expect(open?.door).toMatchObject({ x: 6, nx: 1 });
    expect(open && toggleOpen(beside, open, spot, guessed)).toMatchObject({ open: [], door: guessed });
    // on the far side of the house it stays
    const far = { x: 0, y: 0, z: -4, nx: 0, nz: -1 };
    expect(toggleOpen({ low, doors: [doorOn(0, -4, 0, -1)] }, { ...NO_CHANGES, door: far }, spot, far)?.door).toEqual(far);
  });

  it('leaves the guessed place to a door that has come there meanwhile', () => {
    const guessed = { x: 2, y: 0, z: 4, nx: 0, nz: 1 };
    const open = toggleOpen(beside, { ...NO_CHANGES, door: guessed }, spot, guessed);
    const more = open && { ...open, doors: [{ ...guessed, kind: 0, paint: 0 }] };
    expect(more && toggleOpen(beside, more, spot, guessed)).toMatchObject({ open: [], door: null, doors: [{ x: 2 }] });
  });

  it('does not take the door from another side of the house', () => {
    const open = toggleOpen({ low, doors: [doorOn(0, -4, 0, -1)] }, NO_CHANGES, spot);
    expect(open).toMatchObject({ door: null, open: [{}] });
  });

  it('puts it beside another door that is there already', () => {
    const middle = toggleOpen(beside, NO_CHANGES, spot)?.door;
    if (!middle) throw new Error('no door');
    const next = toggleOpen(beside, { ...NO_CHANGES, doors: [{ ...middle, kind: 0, paint: 0 }] }, spot);
    expect(next?.door).toMatchObject({ x: 6, nx: 1 });
    expect(Math.abs((next?.door?.z ?? NaN) - middle.z)).toBeGreaterThanOrEqual(1.95);
  });

  it('does nothing where the roof is the house\'s own', () => {
    expect(toggleOpen(beside, NO_CHANGES, { x: 0, z: 4 })).toBeNull();
  });
});
