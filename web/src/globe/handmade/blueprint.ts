// A building that somebody of ours has modelled by hand, as numbers: what scene.ts would else work out from the state's shape.
// Metres, x along the building and z to the viewer's side of it, before `middle` is taken off.
import type { TileBuilding } from '@khelias/geo/state/types';
import type { Triple } from '@khelias/geo/house/parts';
import type { OnWall } from '@khelias/geo/house/shape';
import type { Finish } from '../kit.ts';

/** A block with upright walls, of boards where nothing else is said, and a flat roof. `ridge` lifts that to a gable, `low` is
    where the walls begin when they stand on another block, and that one is `covered`: it has no roof of its own. */
export interface Block {
  x: readonly [number, number]; z: readonly [number, number]; high: number; color: string;
  finish?: Finish; ridge?: { along: 'x' | 'z'; high: number }; low?: number; covered?: true;
}
/** A window's middle on its wall, and which of `kinds` it is when it is not a `pane`. */
export interface Opening extends OnWall { lit?: boolean; kind?: number }
/** `posts` and `rails` divide it, as shares of its width and height from its middle. */
export interface Glazing { width: number; height: number; posts: readonly number[]; rails: readonly number[]; frame: string }
/** A box, or a pipe that stands, in a colour or in what the globe itself is made of. `lit` comes on with the windows, and so
    does a colour that `shines`, a sign's. */
export interface Bit { of: string; at: Triple; size: Triple; tip?: number; round?: boolean; shines?: boolean }

export interface Blueprint {
  /** the form that it is written in: a page shows only a form that it knows. 2 has all that is not needed in a block or in a
      window, `kinds` and `trees` */
  v: 1 | 2;
  /** the building's number in the state's register, whose facts of it are told */
  ehr?: string;
  /** what it is when it is not a building: the page has its own words for each of these, and those of a building for one that it does not know */
  what?: 'chip';
  /** seeds what is invented around it: the trees */
  seed: string;
  middle: readonly [number, number];
  /** degrees that it is turned from the way it is written here, any number */
  turn: number;
  /** the glass's radius */
  radius: number;
  blocks: readonly Block[];
  pane: { width: number; height: number };
  kinds?: readonly Glazing[];
  panes: readonly Opening[];
  /** firs that stand between its parts: x, z and height */
  trees?: readonly Triple[];
  bits: readonly Bit[];
  /** where smoke comes out */
  mouth: Triple;
}

/** A block's sides from the middle of the building. */
const sidesOf = ({ middle: [mx, mz] }: Blueprint, { x: [x0, x1], z: [z0, z1] }: Block) => [x0 - mx, x1 - mx, z0 - mz, z1 - mz] as const;

export const wallsOf = (blueprint: Blueprint, block: Block): number[] => {
  const { high, low = 0, ridge } = block;
  const [a, b, c, d] = sidesOf(blueprint, block);
  const upright = ([[a, d, b, d], [b, d, b, c], [b, c, a, c], [a, c, a, d]] as const)
    .flatMap(([px, pz, qx, qz]) => [px, low, pz, qx, low, qz, qx, high, qz, px, low, pz, qx, high, qz, px, high, pz]);
  if (!ridge) return upright;
  const [x, z] = [(a + b) / 2, (c + d) / 2];
  return [...upright, ...(ridge.along === 'x'
    ? [b, high, d, b, high, c, b, ridge.high, z, a, high, c, a, high, d, a, ridge.high, z]
    : [a, high, d, b, high, d, x, ridge.high, d, b, high, c, a, high, c, x, ridge.high, c])];
};

function roofOf(blueprint: Blueprint, block: Block): number[] {
  const { covered, ridge } = block;
  if (covered) return [];
  const [a, b, c, d] = sidesOf(blueprint, block);
  const top = block.high + 0.1;
  if (!ridge) return [a, top, c, a, top, d, b, top, d, a, top, c, b, top, d, b, top, c];
  const [x, z, up] = [(a + b) / 2, (c + d) / 2, ridge.high + 0.1];
  return ridge.along === 'x'
    ? [a, up, z, a, top, d, b, top, d, a, up, z, b, top, d, b, up, z, b, up, z, b, top, c, a, top, c, b, up, z, a, top, c, a, up, z]
    : [x, up, c, a, top, c, a, top, d, x, up, c, a, top, d, x, up, d, x, up, d, b, top, d, b, top, c, x, up, d, b, top, c, x, up, c];
}

/** The building as the rest of the scene knows one: trees and snow keep off it. */
export function shapeOf(blueprint: Blueprint, x: number, y: number): TileBuilding {
  const { seed, middle: [mx, mz], blocks } = blueprint;
  const wide = (ends: readonly number[]) => 2 * Math.max(...ends.map(Math.abs));
  const h = Math.max(...blocks.map((b) => b.ridge?.high ?? b.high));
  return {
    etak: seed, ehr: '', ads: '', tyyp: 20, als: '', x, y, h, northDeg: 0, roofFaces: blocks.length,
    size: [wide(blocks.flatMap((b) => b.x.map((v) => v - mx))), h, wide(blocks.flatMap((b) => b.z.map((v) => v - mz)))],
    walls: blocks.flatMap((b) => wallsOf(blueprint, b)),
    roofs: blocks.flatMap((b) => roofOf(blueprint, b)),
    wallAo: [], sokkel: [], fascia: [], footprint: [],
  };
}
