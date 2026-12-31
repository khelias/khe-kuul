// What a touch on the house does while its door or its windows are being put right.
import { doorUnder, hasDoor, partAt, type LowPart } from '@khelias/geo/house/canopy';
import { before, doorAt, DOOR_STEP, same, standing, touched, windowAt, type Changes, type Fittings, type MoreDoor, type OnWall } from '@khelias/geo/house/shape';
import { MOST, MOST_DOORS, MOST_OPEN } from './link.ts';

const at = ({ x, y, z, nx, nz }: OnWall): OnWall => ({ x, y, z, nx, nz });
/** The same as a link gives it back, so that the door stands in one place for who puts it there and who opens the link. */
export const kept = (door: OnWall): OnWall => {
  const dm = (v: number) => Math.round(v * 10) / 10;
  return { ...at(door), x: dm(door.x), z: dm(door.z) };
};
const near = (a: OnWall, b: OnWall) => same(a, b, 0.6, 0.6);

type Doors = Pick<Fittings, 'doors'>;
export const doorCount = ({ doors }: Doors) => standing(doors).length;

/** The door that a touch is on, its step and its little roof too, as its place in the list; null where there is none. */
export function doorUnderTouch({ doors }: Doors, { x, y, z }: Pick<OnWall, 'x' | 'y' | 'z'>): number | null {
  const which = doors.findIndex((d) => {
    if (!d || y > 3) return false;
    const { out, aside } = before(d, x, z);
    return out > -0.2 && out < 1.3 && aside < d.width / 2 + 0.4;
  });
  return which < 0 ? null : which;
}

/** Metres between the middles of two doors that stand as near as they can. */
const APART = 1.9;
/** The nearest door on the same wall, when it leaves no room for another one here; null for none. */
export function doorBeside({ doors }: Doors, spot: OnWall): number | null {
  const far = (d: OnWall) => Math.hypot(d.x - spot.x, d.z - spot.z);
  let near: number | null = null;
  doors.forEach((d, i) => {
    const before = near === null ? null : doors[near];
    if (d && same(d, spot, APART, Infinity) && (!before || far(d) < far(before))) near = i;
  });
  return near;
}

/** The changes with something of one door beside the front door put right. */
export const editDoor = (changes: Changes, which: number, put: Partial<MoreDoor>): Changes =>
  ({ ...changes, doors: changes.doors.map((d, i) => (i === which - 1 ? { ...d, ...put } : d)) });

/** Where a door can stand there; null where it cannot, or would not any more once a link has rounded its place. */
function placeFor(walls: Fittings['walls'], spot: OnWall, doors: Fittings['doors']): OnWall | null {
  const others = standing(doors);
  const door = doorAt(walls, spot, undefined, others);
  return door && doorAt(walls, kept(door), undefined, others, true) && kept(door);
}

/** One of the doors there instead; null where that wall has no room. */
export function moveDoor({ walls, doors }: Doors & Pick<Fittings, 'walls'>, changes: Changes, spot: OnWall, which = 0): Changes | null {
  const door = placeFor(walls, spot, doors.filter((_, i) => i !== which));
  return door && (which === 0 ? { ...changes, door } : editDoor(changes, which, door));
}

/** One more door there, of this kind and colour; null where there is no room, or enough of them already. */
export function addDoor({ walls, doors }: Doors & Pick<Fittings, 'walls'>, changes: Changes, spot: OnWall, look: Pick<MoreDoor, 'kind' | 'paint'>): Changes | null {
  const door = placeFor(walls, spot, doors);
  const [now = null, ...more] = doors;
  // a house that shows no front door gets it first
  if (door && !now) return { ...changes, door, style: { ...changes.style, door: look.kind, paint: look.paint } };
  // at the limit one that the house has no room for gives way
  const lost = changes.doors.length < MOST_DOORS ? changes.doors.length : more.indexOf(null);
  if (!door || lost < 0) return null;
  // the house looks for the front door's place by itself only as long as it is the only one
  return { ...changes, door: changes.door ?? (now && kept(now)), doors: [...changes.doors.filter((_, i) => i !== lost), { ...door, ...look }] };
}

/** The changes with the front door kept where the house has put it by itself, when there are others beside it: in the link
 * it would come out elsewhere, and move when they do. So it is too on a house whose front side is known. */
export function pinned({ doors: [door] }: Doors, changes: Changes, front?: number): Changes {
  return door && !changes.door && (changes.doors.length > 0 || front !== undefined) ? { ...changes, door: kept(door) } : changes;
}

/** The house without one of its doors. The next one takes the front door's place, as it is; null for the last one. */
export function removeDoor({ doors }: Doors, changes: Changes, which: number): Changes | null {
  if (doorCount({ doors }) < 2) return null;
  const without = (which: number) => changes.doors.filter((_, i) => i !== which - 1);
  if (which > 0) return { ...changes, doors: without(which) };
  const next = doors.findIndex((d, i) => i > 0 && d !== null);
  const door = changes.doors[next - 1];
  return door ? { ...changes, door: at(door), doors: without(next), style: { ...changes.style, door: door.kind, paint: door.paint } } : null;
}

/** Takes the walls from under the lower roof there, or puts them back; null where there is no lower roof. The front door
 * comes in under it, beside any other door there, when it was on those walls or looks the same way: a terrace behind the
 * house does not take it. A door that was only `guessed` moves like one that nobody has put anywhere. */
export function toggleOpen({ low, doors: [now] }: Doors & { low: readonly LowPart[] }, changes: Changes, spot: Pick<OnWall, 'x' | 'z'>, guessed: OnWall | null = null): Changes | null {
  const part = partAt(low, spot);
  if (!part) return null;
  const open = changes.open ?? [];
  const others = open.filter((o) => partAt(low, o) !== part);
  // a door that was put somewhere else stays there
  const put = changes.door && !(guessed && near(changes.door, guessed)) ? changes.door : null;
  const own = put && !hasDoor(part, put) ? put : null;
  // a link knows a place to a decimetre
  const apart = DOOR_STEP + 0.1;
  // where another door has come meanwhile, the house looks for a place itself
  const back = guessed && !changes.doors.some((d) => same(d, guessed, apart - 0.05, 1)) ? kept(guessed) : null;
  if (others.length < open.length) return { ...changes, open: others, door: own ?? back };
  if (open.length >= MOST_OPEN) return null;
  const middle = doorUnder(part);
  const places = middle ? [0, 1, -1, 2, -2].map((n): OnWall => ({ ...middle, x: middle.x + middle.nz * n * apart, z: middle.z - middle.nx * n * apart })) : [];
  const under = places.find((p) => hasDoor(part, p) && !changes.doors.some((d) => same(d, p, apart - 0.05, 1)));
  const moves = under && (!now || hasDoor(part, now) || now.nx * under.nx + now.nz * under.nz > 0.7);
  return { ...changes, open: [...open, { x: part.x, z: part.z }], door: own ?? (moves ? under : null) ?? back };
}

/** Takes the touched window away, or puts one on the bare wall; null where none fits. */
export function toggleWindow(house: Fittings, changes: Changes, spot: OnWall): Changes | null {
  const { gone, added } = changes;
  const window = touched(house.windows, spot, house.kind);
  if (window) {
    const own = added.filter((a) => !near(a, window));
    if (own.length < added.length) return { ...changes, added: own };
    return gone.length < MOST ? { ...changes, gone: [...gone, at(window)] } : null;
  }
  // one that was taken away comes back to its very place, instead of any put in its way meanwhile
  const back = (was: OnWall): Changes => ({
    ...changes, gone: gone.filter((g) => g !== was), added: added.filter((a) => !same(a, was, house.kind.width, house.kind.height)),
  });
  const was = touched(gone, spot, house.kind);
  if (was) return back(was);
  const place = windowAt(house, spot);
  if (!place) return null;
  const by = gone.find((g) => near(g, place));
  if (by) return back(by);
  return added.length < MOST ? { ...changes, added: [...added, place] } : null;
}
