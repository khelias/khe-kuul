// A door: five kinds, each a few boxes on the wall round the same step and lamp, and over the front door and those of the homes in a row a little roof.
import type { DoorSpot, OnWall } from '@khelias/geo/house/shape';
import type { Part } from '@khelias/geo/house/parts';
import type * as THREE from 'three';
import type { Kit } from './kit.ts';
import type { DoorKind } from './styles.ts';

/** Metres from side to side, where the wall has the room. */
export const doorWidth = (kind: DoorKind): number => (kind === 'double' ? 1.5 : 1.1);

type Put = (geom: THREE.BufferGeometry, mat: THREE.Material, parts: readonly Part[], shadow?: boolean) => void;
type On = (w: OnWall, size: Part['size'], out: number, up?: number, aside?: number) => Part;

export function buildDoor(door: DoorSpot, kind: DoorKind, paint: string, frame: THREE.Material, kit: Kit, put: Put, on: On, roofed: boolean, alight = true): void {
  const shines = alight ? kit.lit : kit.dark;
  const leaf = kit.paint(paint);
  // what lies on the leaf shows on a pale one and on a dark one
  const line = kit.shade(paint);
  const wide = door.width;
  // one leaf of a double door: its middle, and the glass and the panel on it
  const [side, light] = [wide / 4, wide / 2 - 0.29];
  const box = (mat: THREE.Material, ...parts: [w: number, h: number, up: number, aside?: number, out?: number][]) => {
    put(kit.box, mat, parts.map(([w, h, up, aside = 0, out = 0.13]) => on(door, [w, h, 0.05], out, up, aside)));
  };
  box(frame, [wide + 0.32, 2.42, 1.35, 0, 0.06]);
  box(leaf, [wide, 2.1, 1.25, 0, 0.11]);
  if (kind === 'panel') {
    box(shines, [0.72, 0.5, 1.92]);
    box(line, [0.34, 0.8, 0.98, -0.24], [0.34, 0.8, 0.98, 0.24], [0.05, 0.5, 1.92, 0, 0.15]);
  } else if (kind === 'plank') {
    box(line, ...[-0.36, -0.18, 0, 0.18, 0.36].map((x): [number, number, number, number] => [0.03, 2.05, 1.25, x]));
    box(kit.iron, [0.75, 0.09, 1.95, -0.14, 0.15], [0.75, 0.09, 0.55, -0.14, 0.15]);
  } else if (kind === 'glazed') {
    box(shines, [0.7, 1.35, 1.5]);
    box(leaf, [0.06, 1.35, 1.5, 0, 0.15], [0.7, 0.06, 1.28, 0, 0.15], [0.7, 0.06, 1.74, 0, 0.15]);
  } else if (kind === 'modern') {
    box(shines, [0.16, 1.75, 1.28, 0.27]);
    box(kit.steel, [0.05, 1.2, 1.25, -0.4, 0.18]);
  } else {
    box(shines, [light, 0.8, 1.72, -side], [light, 0.8, 1.72, side]);
    box(line, [0.05, 2.1, 1.25], [light, 0.6, 0.72, -side], [light, 0.6, 0.72, side]);
  }
  if (kind !== 'modern') put(kit.ball, kit.brass, [on(door, [0.05, 0.05, 0.05], 0.18, 1.18, kind === 'double' ? 0.1 : 0.45)]);
  // the lamp beside it, the step and the little roof
  const beside = wide / 2 + 0.5;
  put(kit.box, shines, [on(door, [0.16, 0.26, 0.16], 0.2, 1.9, beside)]);
  const [step, roof] = [on(door, [wide + 0.8, 0.2, 1.1], 0.55, 0.1), on(door, [wide + 0.7, 0.1, 1], 0.5, 2.68)];
  put(kit.box, kit.edge, roofed ? [step, roof] : [step], true);
  const [swept, over] = [on(door, [wide + 0.8, 0.05, 0.4], 0.92, 0.22), on(door, [wide + 0.76, 0.2, 1.06], 0.52, 2.82)];
  put(kit.box, kit.snow, roofed ? [over, swept] : [swept], true);
  if (!alight) return;
  put(kit.square, kit.glow, [on(door, [3, 3, 1], 0.35, 1.9, beside)]);
  put(kit.square, kit.pool, [{ at: [door.x + door.nx * 1.8, 0.17, door.z + door.nz * 1.8], size: [5, 5, 1], tip: -Math.PI / 2 }]);
}
