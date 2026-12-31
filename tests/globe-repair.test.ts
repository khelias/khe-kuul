import { describe, expect, it } from 'vitest';
import { sideOf } from '../web/src/globe/place.ts';
import { MOST as MOST_PUT, addDoor, doorBeside, doorCount, doorUnderTouch, moveDoor, pinned, removeDoor, toggleWindow } from '@khelias/geo/house/repair';
import { doorAt, doorsOf, NO_CHANGES, standing, USUAL, wallsOf, windowsOf, type Changes, type Fittings, type OnWall, type Wall } from '@khelias/geo/house/shape';
import { fromLink, MOST, MOST_DOORS, MOST_OPEN, toLink } from '../web/src/globe/link.ts';
import { house } from '@khelias/geo/house/fixture';

const STOREY = 2.9;
const DOUBLE = 4;
/** The house as it stands with `changes`, as the globe builds it. */
function fittings(changes: Changes = NO_CHANGES, walls = wallsOf(house())): Fittings {
  const doors = doorsOf(walls, changes, 0, 1, [1.1, ...changes.doors.map((d) => (d.kind === DOUBLE ? 1.5 : 1.1))]);
  return { walls, doors, windows: windowsOf(house(), walls, STOREY, standing(doors), USUAL, changes), storey: STOREY, kind: USUAL };
}
const on = (wall: Wall, u: number, y: number): OnWall => ({ x: wall.off * wall.nx + u * wall.nz, y, z: wall.off * wall.nz - u * wall.nx, nx: wall.nx, nz: wall.nz });
const facing = (walls: readonly Wall[], nx: number, nz: number): Wall => {
  const wall = walls.find((w) => w.nx * nx + w.nz * nz > 0.99);
  if (!wall) throw new Error('no such wall');
  return wall;
};
const key = (w: OnWall) => [w.x, w.y, w.z].map((v) => v.toFixed(2)).join(' ');

it('nobody can put right more than a link holds', () => {
  expect(MOST_PUT.windows).toBeLessThanOrEqual(MOST);
  expect(MOST_PUT.doors).toBeLessThanOrEqual(MOST_DOORS);
  expect(MOST_PUT.open).toBeLessThanOrEqual(MOST_OPEN);
});

describe('the front door put right by hand', () => {
  const now = fittings();
  const back = facing(now.walls, 0, -1);

  it('goes to the touched spot, also on a wall it was not on', () => {
    const next = moveDoor(now, NO_CHANGES, on(back, back.from + 4, 1.2));
    expect(next?.door).toMatchObject({ y: 0 });
    const moved = fittings(next ?? NO_CHANGES);
    expect(moved.doors[0]?.nz).toBeCloseTo(-1);
    expect(moved.doors[0]?.u).toBeCloseTo(back.from + 4);
  });

  it('stays on the wall when the touch is at its very end', () => {
    const door = moveDoor(now, NO_CHANGES, on(back, back.from + 0.05, 1))?.door;
    const u = door ? door.x * back.nz - door.z * back.nx : NaN;
    expect(u).toBeGreaterThan(back.from + 0.6);
    expect(u).toBeLessThan(back.from + 1.2);
  });

  it('has no window over it, and leaves the other windows as they are', () => {
    const window = now.windows.find((w) => w.nz < -0.99);
    if (!window) throw new Error('no window at the back');
    const next = fittings(moveDoor(now, NO_CHANGES, { ...window, y: 1 }) ?? NO_CHANGES);
    expect(next.windows.some((w) => key(w) === key(window))).toBe(false);
    const others = (f: Fittings) => f.windows.filter((w) => Math.abs(w.nx) > 0.9).map((w) => `${key(w)} ${String(w.lit)}`);
    expect(others(next)).toEqual(others(now));
  });

  it('does not go where there is no room for it', () => {
    const face = (x: number, wide: number) => wallsOf({ walls: [x, 0, 4, x + wide, 0, 4, x + wide, 3, 4, x, 0, 4, x + wide, 3, 4, x, 3, 4] });
    const [narrow] = face(0, 1.1);
    const [wide] = face(0, 4);
    if (!narrow || !wide) throw new Error('no wall');
    expect(doorAt([narrow], on(narrow, (narrow.from + narrow.to) / 2, 1))).toBeNull();
    expect(doorAt([wide], on(wide, (wide.from + wide.to) / 2, 1))).not.toBeNull();
    // another wall of the house a metre before it
    const opposite = wallsOf({ walls: [0, 0, 5, 4, 0, 5, 4, 3, 5, 0, 0, 5, 4, 3, 5, 0, 3, 5] });
    expect(doorAt([wide, ...opposite], on(wide, (wide.from + wide.to) / 2, 1))).toBeNull();
    expect(doorAt([wide], { ...on(wide, 2, 1), nx: 1, nz: 0 })).toBeNull();
  });

  it('is wide only where the wall has the room, and pushes the windows beside it away', () => {
    const wideDoor = (x: number, wide: number) => {
      const walls = wallsOf({ walls: [x, 0, 4, x + wide, 0, 4, x + wide, 3, 4, x, 0, 4, x + wide, 3, 4, x, 3, 4] });
      return doorsOf(walls, { door: { x: x + wide / 2, y: 0, z: 4, nx: 0, nz: 1 }, doors: [] }, 0, 1, [1.5])[0];
    };
    expect(wideDoor(0, 1.6)?.width).toBe(1.1);
    expect(wideDoor(0, 4)?.width).toBe(1.5);
    const walls = wallsOf(house());
    const [door] = doorsOf(walls, NO_CHANGES, 0, 1, [1.5]);
    if (!door) throw new Error('no door');
    const beside = windowsOf(house(), walls, STOREY, [door], USUAL).filter((w) => w.ground && w.nz > 0.99);
    for (const w of beside) expect(Math.abs(w.x - door.x)).toBeGreaterThan((1.5 + USUAL.width) / 2 + 0.3);
  });

  it('turns the house so that it is seen', () => {
    const b = house();
    const away = sideOf(b, on(back, (back.from + back.to) / 2, 0));
    const front = facing(now.walls, 0, 1);
    expect(Math.abs(away - sideOf(b, on(front, (front.from + front.to) / 2, 0)))).toBe(180);
  });
});

describe('more doors than one', () => {
  const now = fittings();
  const [front, back] = [facing(now.walls, 0, 1), facing(now.walls, 0, -1)];
  const look = { kind: 2, paint: 4 };
  const after = (changes: Changes | null): Fittings => fittings(changes ?? NO_CHANGES);
  /** Doors at these places along the back. */
  const withBack = (...us: number[]) => us.reduce<Changes>((c, u) => addDoor(fittings(c), c, on(back, u, 1), look) ?? c, NO_CHANGES);

  it('has a new one where it was touched, and the front door stays where it was', () => {
    const next = addDoor(now, NO_CHANGES, on(back, 0, 1.2), look);
    expect(next?.doors).toHaveLength(1);
    expect(next?.doors[0]).toMatchObject({ y: 0, ...look });
    expect(next?.door).toMatchObject({ x: now.doors[0]?.x, z: now.doors[0]?.z });
    expect(doorCount(after(next))).toBe(2);
  });

  it('puts one beside another, and none into it', () => {
    const [door] = now.doors;
    if (!door) throw new Error('no door');
    const beside = after(addDoor(now, NO_CHANGES, on(front, door.u + 0.7, 1), look)).doors[1];
    expect(Math.abs((beside?.u ?? NaN) - door.u)).toBeGreaterThanOrEqual(1.1 + 0.8 - 1e-6);
    expect(addDoor(now, NO_CHANGES, { ...door, y: 1 }, look)).toBeNull();
    const narrow = wallsOf({ walls: [0, 0, 4, 2.6, 0, 4, 2.6, 3, 4, 0, 0, 4, 2.6, 3, 4, 0, 3, 4] });
    const one = fittings(NO_CHANGES, narrow);
    expect(one.doors[0]).not.toBeNull();
    expect(addDoor(one, NO_CHANGES, { x: 0.8, y: 1, z: 4, nx: 0, nz: 1 }, look)).toBeNull();
  });

  it('has no window over any of them', () => {
    for (const d of standing(after(withBack(-4, 0, 4)).doors)) {
      const near = after(withBack(-4, 0, 4)).windows.filter((w) => w.nz < -0.99 && Math.abs(w.x - d.x) < (1.1 + USUAL.width) / 2 + 0.3);
      expect(near).toEqual([]);
    }
  });

  it('are four at most, and one that does not fit the house gives way', () => {
    const full = withBack(-4, 0, 4);
    expect(full.doors).toHaveLength(3);
    expect(addDoor(after(full), full, on(front, front.from + 1.5, 1), look)).toBeNull();
    const [first, ...others] = full.doors;
    if (!first) throw new Error('no door');
    const lost: Changes = { ...full, doors: [{ ...first, z: 40 }, ...others] };
    expect(doorCount(after(lost))).toBe(3);
    const next = addDoor(after(lost), lost, on(front, front.from + 1.5, 1), look);
    expect(next?.doors).toHaveLength(3);
    expect(doorCount(after(next))).toBe(4);
  });

  it('moves the one that was picked, and not through another', () => {
    const two = withBack(-4, 4);
    const next = moveDoor(after(two), two, on(back, 0, 1), 2);
    expect(next?.doors[0]).toEqual(two.doors[0]);
    expect(after(next).doors[2]?.u).toBeCloseTo(0);
    expect(next?.doors[1]).toMatchObject(look);
    const onto = moveDoor(after(two), two, on(back, -3, 1), 2);
    expect(Math.abs((after(onto).doors[2]?.u ?? NaN) + 4)).toBeGreaterThanOrEqual(1.9 - 1e-6);
  });

  it('has no room for another right beside one, on its own wall', () => {
    const two = withBack(-4, 4);
    const doors = after(two);
    expect([-5.8, -2.2, 0, 5.8].map((u) => doorBeside(doors, on(back, u, 1)))).toEqual([1, 1, null, 2]);
    // between two it is the nearer one, whichever was there first
    const close = after(withBack(0, 3));
    expect([1.2, 1.8].map((u) => doorBeside(close, on(back, u, 1)))).toEqual([1, 2]);
    expect(doorBeside(now, on(back, 0, 1))).toBeNull();
    expect(doorBeside({ doors: [null] }, on(back, 0, 1))).toBeNull();
  });

  it('takes one away, but not the last; the next one becomes the front door as it is', () => {
    expect(removeDoor(now, NO_CHANGES, 0)).toBeNull();
    const two = withBack(-4, 4);
    expect(removeDoor(after(two), two, 1)?.doors).toEqual([two.doors[1]]);
    const next = removeDoor(after(two), two, 0);
    expect(next?.doors).toEqual([two.doors[1]]);
    expect(next?.door).toMatchObject({ x: two.doors[0]?.x, nz: -1 });
    expect(next?.style).toMatchObject({ door: 2, paint: 4 });
  });

  it('stay narrow where a double one would run into its neighbour', () => {
    const doors = [{ ...on(back, 0, 0), kind: DOUBLE, paint: 0 }, { ...on(back, 1.9, 0), kind: DOUBLE, paint: 0 }];
    const [, a, b] = fittings({ ...NO_CHANGES, doors }).doors;
    if (!a || !b) throw new Error('no doors');
    expect(Math.abs(a.u - b.u)).toBeGreaterThanOrEqual((a.width + b.width) / 2 + 0.8 - 0.15);
    expect(fittings({ ...NO_CHANGES, doors: doors.slice(0, 1) }).doors[1]?.width).toBe(1.5);
  });

  it('come out of a link as they were put', () => {
    const wall = (wide: number, turn: number) => {
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      const p = (u: number, y: number) => [u * c + 4 * s, y, 4 * c - u * s];
      return wallsOf({ walls: [...p(0, 0), ...p(wide, 0), ...p(wide, 3), ...p(0, 0), ...p(wide, 3), ...p(0, 3)] });
    };
    const drawn = (f: Fittings) => f.doors.map((d) => d && [d.x, d.z, d.width].map((v) => v.toFixed(2)).join(' '));
    let [two, tried] = [0, 0];
    for (let wide = 3; wide < 10; wide += 0.37) {
      for (const turn of [0, 0.3, 1.1]) {
        const walls = wall(wide, turn);
        for (let k = 0.05; k < 1; k += 0.13) {
          const [w] = walls;
          if (!w) throw new Error('no wall');
          const touch = on(w, w.from + (w.to - w.from) * k, 1);
          const next = addDoor(fittings(NO_CHANGES, walls), NO_CHANGES, touch, { kind: DOUBLE, paint: 1 });
          tried++;
          if (!next) continue;
          const back = fromLink(toLink({ code: '', x: 500250, y: 6500250, color: '#a8483a', facts: null, changes: next }, ['#a8483a']), ['#a8483a'])?.changes;
          const [here, there] = [fittings(next, walls), fittings(back, walls)];
          expect(drawn(there)).toEqual(drawn(here));
          expect(doorCount(here)).toBe(2);
          two++;
        }
      }
    }
    expect(two).toBeGreaterThan(tried / 4);
  });

  it('keep apart on a front that is in two pieces, and in an inner corner', () => {
    const [left, right] = [[-6, 4], [0, 4.1]] as const;
    const piece = ([x, z]: readonly [number, number]) => [x, 0, z, x + 6, 0, z, x + 6, 3, z, x, 0, z, x + 6, 3, z, x, 3, z];
    const walls = wallsOf({ walls: [...piece(left), ...piece(right)] });
    const now = fittings({ ...NO_CHANGES, door: { x: -0.7, y: 0, z: 4, nx: 0, nz: 1 } }, walls);
    const next = addDoor(now, { ...NO_CHANGES, door: { x: -0.7, y: 0, z: 4, nx: 0, nz: 1 } }, { x: 0.9, y: 1, z: 4.1, nx: 0, nz: 1 }, look);
    expect((next?.doors[0]?.x ?? NaN) + 0.7).toBeGreaterThanOrEqual(1.8);
    // a front to x = 0, where a wing comes forward
    const corner = wallsOf({ walls: [...piece(left), 0, 0, 4, 0, 0, 10, 0, 3, 10, 0, 0, 4, 0, 3, 10, 0, 3, 4] });
    const near: Changes = { ...NO_CHANGES, door: { x: -1, y: 0, z: 4, nx: 0, nz: 1 } };
    const wing = addDoor(fittings(near, corner), near, { x: 0, y: 1, z: 5.2, nx: -1, nz: 0 }, look)?.doors[0];
    // past the step of the other, with half of its own
    expect(wing).toMatchObject({ x: 0, nx: -1 });
    expect(wing?.z).toBeGreaterThanOrEqual(4 + 1.1 + 0.95 - 0.06);
  });

  it('starts with the front door on a house that shows none', () => {
    const none: Fittings = { ...now, doors: [null] };
    const next = addDoor(none, NO_CHANGES, on(back, 0, 1), look);
    expect(next).toMatchObject({ door: { nz: -1 }, doors: [], style: { door: 2, paint: 4 } });
  });

  it('keep the front door where the house has put it', () => {
    const others = withBack(0);
    expect(pinned(now, NO_CHANGES)).toBe(NO_CHANGES);
    expect(pinned(after(others), { ...others, door: null }).door).toMatchObject({ x: 0, z: 4 });
    // alone it goes on coming in under a roof that is opened
    expect(pinned(now, { ...NO_CHANGES, open: [] }).door).toBeNull();
  });

  it('are found by a touch on the leaf, the step or the roof, and not above', () => {
    const two = after(withBack(0));
    const touch = (y: number, out: number, aside = 0) => doorUnderTouch(two, { x: aside, y, z: -4 - out });
    expect([touch(1, 0), touch(0.2, 1), touch(2.8, 0.9)]).toEqual([1, 1, 1]);
    expect([touch(4.4, 0), touch(1, 2), touch(1, 0, 2)]).toEqual([null, null, null]);
    expect(two.doors[0] && doorUnderTouch(two, two.doors[0])).toBe(0);
  });
});

describe('a window put right by hand', () => {
  const now = fittings();
  const [window] = now.windows;
  if (!window) throw new Error('no windows');

  it('is taken away by a touch, and comes back by another', () => {
    const gone = toggleWindow(now, NO_CHANGES, { ...window, y: window.y + 0.3 });
    expect(gone?.gone).toHaveLength(1);
    const without = fittings(gone ?? NO_CHANGES);
    expect(without.windows).toHaveLength(now.windows.length - 1);
    const back = toggleWindow(without, gone ?? NO_CHANGES, window);
    expect(back).toEqual(NO_CHANGES);
  });

  it('comes back to its very place in a dormer too, where no storey has its height', () => {
    const dormer = { ...window, y: 7.13 };
    const without: Changes = { ...NO_CHANGES, gone: [window, dormer] };
    expect(toggleWindow({ ...now, windows: [] }, without, { ...dormer, y: 7.5 })).toEqual({ ...NO_CHANGES, gone: [window] });
  });

  it('comes back instead of one that was put in its way', () => {
    const beside = { ...window, x: window.x + window.nz * 0.9, z: window.z - window.nx * 0.9 };
    const far = { ...window, y: window.y + 6 };
    expect(toggleWindow({ ...now, windows: [] }, { ...NO_CHANGES, gone: [window], added: [beside, far] }, window)).toEqual({ ...NO_CHANGES, added: [far] });
  });

  it('is put on a bare wall at the height of the others, and taken away again', () => {
    const end = facing(now.walls, 1, 0);
    const bare: Fittings = { ...now, windows: now.windows.filter((w) => w.nx < 0.9) };
    const next = toggleWindow(bare, NO_CHANGES, on(end, (end.from + end.to) / 2, 1.2));
    expect(next?.added).toHaveLength(1);
    expect(next?.added[0]?.y).toBeCloseTo(USUAL.sill + USUAL.height / 2);
    const added = next?.added[0];
    if (!added || !next) throw new Error('not added');
    expect(toggleWindow({ ...bare, windows: [{ ...added, lit: true, ground: true }] }, next, added)?.added).toHaveLength(0);
  });

  it('does not go over the door nor off the wall', () => {
    const [door] = now.doors;
    if (!door) throw new Error('no door');
    const beside = toggleWindow(now, NO_CHANGES, { ...door, y: 1.2 });
    for (const a of beside?.added ?? []) expect(Math.hypot(a.x - door.x, a.z - door.z)).toBeGreaterThan(1);
    expect(toggleWindow(now, NO_CHANGES, { ...door, y: 9 })).toBeNull();
  });

  it('from an old link is left out when it no longer fits', () => {
    const [door] = now.doors;
    if (!door) throw new Error('no door');
    expect(fittings({ ...NO_CHANGES, added: [{ ...door, y: 1.6 }, { ...door, y: 30 }] }).windows).toHaveLength(now.windows.length);
  });
});
