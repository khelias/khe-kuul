import type { TileBuilding } from '@khelias/geo/state/types';
import type { Grown } from './trees.ts';
import { seeded } from '@khelias/geo/house/random';
import { sideAt, sideOfWall } from '@khelias/geo/house/front';
import { before, doorAt, frontDoor, wallsOf, type OnWall } from '@khelias/geo/house/shape';

/** How far below the glass's middle the ground lies, as a share of its radius. */
export const GROUND = 0.36;
/** The ground's radius inside the glass, as a share of the glass's radius. */
export const GROUND_R = Math.sqrt(1 - GROUND * GROUND);

/** Where the viewer first stands, turned a little so that two sides of the house show. */
export const VIEW = 0.42;

/** The smallest glass, in metres of the real place: a small house still fills a good part of it. */
const MIN_RADIUS_M = 14;

export interface PlacedBuilding {
  building: TileBuilding;
  /** metres from the chosen building's middle: x to the scene's right, z towards the viewer */
  x: number;
  z: number;
  /** turn about the vertical, radians, anticlockwise seen from above */
  turn: number;
}

export interface TreeSpot {
  x: number;
  z: number;
  height: number;
}

/** The glass's radius in metres, so that the chosen building stands whole inside it with air around. */
export function glassRadius(main: Pick<TileBuilding, 'size'>): number {
  const [w, h, d] = main.size;
  return Math.max(MIN_RADIUS_M, Math.hypot(w, d) / 2 / 0.68, h / 0.86);
}

/** How high the glass is over the ground, as a share of its radius, at `r` from the middle. */
const roomAt = (r: number) => Math.sqrt(1 - r * r) + GROUND;

function fits(size: TileBuilding['size'], x: number, z: number, turn: number, radius: number): boolean {
  const [w, h, d] = size;
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([i = 0, j = 0]) => {
    const [lx, lz] = [(i * w) / 2, (j * d) / 2];
    const r = Math.hypot(x + lx * c + lz * s, z - lx * s + lz * c) / radius;
    return r < 0.9 && h / radius < roomAt(r) - 0.04;
  });
}

/** Whether one stands where the other does, as a whole row does over the one section the register gives. */
function sameGround(a: TileBuilding, b: TileBuilding): boolean {
  const middleIn = (p: TileBuilding, of: TileBuilding) => {
    const [east, north, turn] = [p.x - of.x, p.y - of.y, (of.northDeg * Math.PI) / 180];
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    return Math.abs(east * c + north * s) < of.size[0] / 2 && Math.abs(north * c - east * s) < of.size[2] / 2;
  };
  return middleIn(a, b) || middleIn(b, a);
}

/** Which way the viewer is, in the metres of a building turned by `turn`. */
export function facing(turn: number): [number, number] {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return [Math.sin(VIEW) * c - Math.cos(VIEW) * s, Math.sin(VIEW) * s + Math.cos(VIEW) * c];
}

/** How many degrees the chosen building is turned from the way the data has it: a long side to the viewer, and
 * of the two the one from which the front door is seen. */
export function sideOf(main: TileBuilding, chosen: OnWall | null = null): number {
  const quarter = main.size[2] > main.size[0] ? 90 : 0;
  const walls = wallsOf(main);
  const seen = (turn: number) => {
    const [x, z] = facing((-turn * Math.PI) / 180);
    const door = frontDoor(walls, chosen, x, z);
    return door ? door.nx * x + door.nz * z : 0;
  };
  return seen(quarter) < 0 && seen(quarter + 180) > 0 ? quarter + 180 : quarter;
}

/** The same for a house whose front side is known, by its compass bearing: the side with the front door, or the one that
 * looks that way once the door has no room there any more. A house without it stands as houses always did. */
export function turnOf(main: TileBuilding, chosen: OnWall | null, front: number | undefined): number {
  if (front === undefined) return sideOf(main, chosen);
  const door = chosen && doorAt(wallsOf(main), chosen);
  return (door ? sideOfWall(door) : sideAt(main, front)) * 90;
}

/** Its front door as long as nobody has said where it is. */
export const usualDoor = (main: TileBuilding) => frontDoor(wallsOf(main), null, ...facing((-sideOf(main) * Math.PI) / 180));

/** The chosen building in the middle, turned by `quarter` degrees, and the neighbours that fit whole. */
export function placeBuildings(main: TileBuilding, all: readonly TileBuilding[], radius: number, quarter = sideOf(main)): PlacedBuilding[] {
  const view = ((main.northDeg + quarter) * Math.PI) / 180;
  const [c, s] = [Math.cos(view), Math.sin(view)];
  const placed: PlacedBuilding[] = [{ building: main, x: 0, z: 0, turn: (-quarter * Math.PI) / 180 }];
  for (const b of all) {
    if (b === main || (b.etak !== '' && b.etak === main.etak) || sameGround(b, main)) continue;
    const [east, north] = [b.x - main.x, b.y - main.y];
    const x = east * c + north * s;
    const z = east * s - north * c;
    const turn = (b.northDeg * Math.PI) / 180 - view;
    if (fits(b.size, x, z, turn, radius)) placed.push({ building: b, x, z, turn });
  }
  return placed;
}

/** The front door and which way it looks, in the scene's metres. */
export interface Door {
  x: number;
  z: number;
  nx: number;
  nz: number;
  /** the doors beside it, which have no path */
  others?: readonly Omit<Door, 'others'>[];
}

/** Metres before a door without a path that nothing stands in. */
export const STEP_OUT = 3;

/** Whether something `gap` metres wide on each side stands clear of the buildings, the path to the front door and the steps of the other doors. */
export function clear(placed: readonly PlacedBuilding[], door: Door | null, x: number, z: number, gap: number): boolean {
  if (door) {
    const inWay = (d: Door, far: number) => {
      const { out, aside } = before(d, x, z);
      return out > -gap && out < far && aside < gap + 0.8;
    };
    if (inWay(door, Infinity) || door.others?.some((o) => inWay(o, STEP_OUT + gap))) return false;
  }
  return placed.every((p) => {
    const [dx, dz] = [x - p.x, z - p.z];
    const [c, s] = [Math.cos(p.turn), Math.sin(p.turn)];
    return Math.abs(dx * c - dz * s) > p.building.size[0] / 2 + gap || Math.abs(dx * s + dz * c) > p.building.size[2] / 2 + gap;
  });
}

/** What stands in the yard already, with the room it takes on each side. */
export interface Taken {
  x: number;
  z: number;
  gap?: number;
}

/** Whether something `gap` metres wide on each side is out of the trees' branches. */
export const outOfTrees = (trees: readonly TreeSpot[], x: number, z: number, gap: number) =>
  trees.every((t) => Math.hypot(t.x - x, t.z - z) > gap * 0.8 + t.height * 0.23);

/** Room `gap` metres wide on each side in the yard before the chosen building, to one side of the viewer's sight; null when there is none. */
export function freeSpot(placed: readonly PlacedBuilding[], radius: number, door: Door | null, taken: readonly Taken[] = [], gap = 1, trees: readonly TreeSpot[] = []): { x: number; z: number } | null {
  for (const [r1, r2, ...asides] of [[0.74, 0.66, -0.62, 0.62, -0.45, 0.45, -0.8, 0.8], [0.74, 0.66, -1, 1, -0.25, 0.25, -1.2, 1.2], [0.56, 0.48, -0.5, 0.5, -0.8, 0.8, -1.1, 1.1]] as const) {
    for (const [aside, r] of asides.flatMap((a) => [[a, r1], [a, r2]] as const)) {
      const [x, z] = [r * radius * Math.sin(VIEW + aside), r * radius * Math.cos(VIEW + aside)];
      if (clear(placed, door, x, z, gap) && outOfTrees(trees, x, z, gap) && taken.every((t) => Math.hypot(t.x - x, t.z - z) > gap + (t.gap ?? 1) + 1.5)) return { x, z };
    }
  }
  return null;
}

/** The metres beside a tree that its branches take. */
const branches = (height: number) => height * 0.24 + 0.8;

/** The trees that really stand there, where they do: as high as the glass and the house's own size let them, and none before the house. */
function grownTrees(grown: readonly Grown[], placed: readonly PlacedBuilding[], radius: number, door: Door | null): TreeSpot[] {
  const [main] = placed;
  if (!main) return [];
  // as placeBuildings turns the neighbours
  const view = (main.building.northDeg * Math.PI) / 180 - main.turn;
  const [c, s] = [Math.cos(view), Math.sin(view)];
  return grown.flatMap(({ east, north, height: real }) => {
    const [x, z] = [east * c + north * s, east * s - north * c];
    const r = Math.hypot(x, z) / radius;
    const near = x * Math.sin(VIEW) + z * Math.cos(VIEW);
    const aside = x * Math.cos(VIEW) - z * Math.sin(VIEW);
    if (r > 0.88 || (near > 0 && Math.abs(aside) < radius * 0.6)) return [];
    let height = Math.min(real, radius * 0.72, (roomAt(r) - 0.08) * radius);
    // the lowest branches reach the furthest, and the glass is narrower there than at its middle
    const inside = (h: number) => r + (h * 0.27) / radius < Math.sqrt(1 - Math.min(0, (h * 0.12) / radius - GROUND) ** 2) - 0.01;
    // one that leans over a roof or through the glass is drawn slimmer
    while (height > 2 && !(inside(height) && clear(placed, door, x, z, branches(height)))) height *= 0.85;
    return height > 2 ? [{ x, z, height }] : [];
  });
}

/** Room beside the front door, where its lamp shines, for something `gap` metres wide on each side; null when there is none. */
export function doorSpot(placed: readonly PlacedBuilding[], radius: number, door: Door | null, taken: readonly Taken[], gap: number, trees: readonly TreeSpot[] = []): { x: number; z: number } | null {
  if (!door) return null;
  for (const out of [1.7, 2.6, 3.6]) {
    for (const aside of [gap + 0.9, -gap - 0.9, gap + 2, -gap - 2]) {
      const [x, z] = [door.x + door.nx * out + door.nz * aside, door.z + door.nz * out - door.nx * aside];
      if (Math.hypot(x, z) < radius * 0.78 && clear(placed, door, x, z, gap) && outOfTrees(trees, x, z, gap) && taken.every((t) => Math.hypot(t.x - x, t.z - z) > gap + (t.gap ?? 1))) return { x, z };
    }
  }
  return null;
}

/** Trees on the free ground, none in or right in front of a building: the real ones where they are known, and a few invented
 * ones where there are none, or hardly any. */
export function treesFor(placed: readonly PlacedBuilding[], radius: number, door: Door | null = null, grown: readonly Grown[] | null = null): TreeSpot[] {
  const random = seeded(`trees ${placed[0]?.building.etak ?? ''}`);
  const wanted = grown ? 4 : Math.max(5, 15 - placed.length);
  const trees = grown ? grownTrees(grown, placed, radius, door) : [];
  for (let tries = 0; tries < 400 && trees.length < wanted; tries++) {
    const angle = random() * Math.PI * 2;
    const r = radius * (0.45 + 0.42 * random());
    const [x, z] = [r * Math.cos(angle), r * Math.sin(angle)];
    const height = Math.min(radius * 0.42, 5 + 6 * random()) * (0.8 + 0.4 * random());
    // the view of the chosen building stays open
    const near = x * Math.sin(VIEW) + z * Math.cos(VIEW);
    const aside = x * Math.cos(VIEW) - z * Math.sin(VIEW);
    if (near > -radius * 0.15 && Math.abs(aside) < radius * 0.6) continue;
    if (height / radius > roomAt(r / radius) - 0.08) continue;
    if (clear(placed, door, x, z, branches(height)) && trees.every((t) => Math.hypot(t.x - x, t.z - z) > (t.height + height) * 0.17)) trees.push({ x, z, height });
  }
  return trees;
}
