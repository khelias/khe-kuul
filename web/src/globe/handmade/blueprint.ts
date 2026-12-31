// A building that somebody of ours has modelled by hand, as numbers: what scene.ts would else work out from the state's shape.
// Metres, x along the building and z to the viewer's side of it, before `middle` is taken off.
import type { TileBuilding } from '@khelias/geo/state/types';
import type { Triple } from '@khelias/geo/house/parts';
import type { OnWall } from '@khelias/geo/house/shape';

/** A block with upright walls and a flat roof. */
export interface Block { x: readonly [number, number]; z: readonly [number, number]; high: number; color: string }
/** A window's middle on its wall. */
export interface Opening extends OnWall { lit?: boolean }
/** A box, or a pipe that stands, in a colour or in what the globe itself is made of. `lit` comes on with the windows. */
export interface Bit { of: string; at: Triple; size: Triple; tip?: number; round?: boolean }

export interface Blueprint {
  /** the form that it is written in: a page shows only a form that it knows */
  v: 1;
  /** the building's number in the state's register, whose facts of it are told */
  ehr?: string;
  /** seeds what is invented around it: the trees */
  seed: string;
  middle: readonly [number, number];
  /** degrees that it is turned from the way it is written here, any number */
  turn: number;
  /** the glass's radius */
  radius: number;
  blocks: readonly Block[];
  pane: { width: number; height: number };
  panes: readonly Opening[];
  bits: readonly Bit[];
  /** where smoke comes out */
  mouth: Triple;
}

export const wallsOf = ({ middle: [mx, mz] }: Blueprint, { x: [x0, x1], z: [z0, z1], high }: Block): number[] => {
  const [a, b, c, d] = [x0 - mx, x1 - mx, z0 - mz, z1 - mz];
  return ([[a, d, b, d], [b, d, b, c], [b, c, a, c], [a, c, a, d]] as const)
    .flatMap(([px, pz, qx, qz]) => [px, 0, pz, qx, 0, qz, qx, high, qz, px, 0, pz, qx, high, qz, px, high, pz]);
};

/** The building as the rest of the scene knows one: trees and snow keep off it. */
export function shapeOf(blueprint: Blueprint, x: number, y: number): TileBuilding {
  const { seed, middle: [mx, mz], blocks } = blueprint;
  const wide = (ends: readonly number[]) => 2 * Math.max(...ends.map(Math.abs));
  const h = Math.max(...blocks.map((b) => b.high));
  return {
    etak: seed, ehr: '', ads: '', tyyp: 20, als: '', x, y, h, northDeg: 0, roofFaces: blocks.length,
    size: [wide(blocks.flatMap((b) => b.x.map((v) => v - mx))), h, wide(blocks.flatMap((b) => b.z.map((v) => v - mz)))],
    walls: blocks.flatMap((b) => wallsOf(blueprint, b)),
    roofs: blocks.flatMap(({ x: [x0, x1], z: [z0, z1], high }) => {
      const [a, b, c, d, top] = [x0 - mx, x1 - mx, z0 - mz, z1 - mz, high + 0.1];
      return [a, top, c, a, top, d, b, top, d, a, top, c, b, top, d, b, top, c];
    }),
    wallAo: [], sokkel: [], fascia: [], footprint: [],
  };
}
