// The trees that really stand round a house, read from the state's map of how high things are over the ground
// (Maa- ja Ruumiamet, layer nDSM, measured from the air). The map has no list of trees, only a colour for each band of
// heights, so a tree is where something higher than its surroundings is not a building.
import type { TileBuilding } from '@khelias/geo/state/types';
import { GROUND_R } from './place.ts';

/** A tree in metres east and north of the chosen building's middle. */
export interface Grown {
  east: number;
  north: number;
  height: number;
}

const MAP = 'https://kaart.maaamet.ee/wms/fotokaart';
/** Metres that a pixel is wide: the map has no more to tell. */
const PIXEL_M = 0.5;
/** Pixels at the foot of the picture where the map writes its owner's name. */
const NAMED = 24;
/** Each band's colour and a height in the middle of it. */
const BANDS = [
  [128, 172, 89, 4], [159, 194, 89, 7.5], [195, 216, 89, 10], [234, 242, 89, 12], [255, 241, 89, 14], [255, 210, 89, 16], [255, 183, 89, 18.5],
  [255, 153, 89, 23], [255, 110, 89, 30],
] as const;
/** More of them than this and the house is not seen for the trees. */
const MOST = 26;

/** The picture's side in pixels, for a glass of `radius` metres. */
export const pixels = (radius: number) => 2 * Math.ceil((radius * GROUND_R) / PIXEL_M);

export function mapUrl({ x, y }: { x: number; y: number }, radius: number): string {
  const side = pixels(radius);
  const half = (side / 2) * PIXEL_M;
  const [e, n] = [Math.round(x), Math.round(y)];
  const box = [e - half, n - half - NAMED * PIXEL_M, e + half, n + half];
  return `${MAP}?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=nDSM&STYLES=&SRS=EPSG:3301&BBOX=${box.join(',')}&WIDTH=${String(side)}&HEIGHT=${String(side + NAMED)}&FORMAT=image/png`;
}

function bandOf(r: number, g: number, b: number): number {
  for (const [br, bg, bb, height] of BANDS) if (Math.abs(r - br) + Math.abs(g - bg) + Math.abs(b - bb) < 24) return height;
  return 0;
}

/** The trees in a picture of `side` pixels a side, its first row the northernmost, round `main`. */
export function readTrees(rgba: ArrayLike<number>, side: number, main: Pick<TileBuilding, 'x' | 'y'>, all: readonly Pick<TileBuilding, 'x' | 'y' | 'size' | 'northDeg'>[]): Grown[] {
  // the picture was asked for by whole metres
  const [shiftE, shiftN] = [Math.round(main.x) - main.x, Math.round(main.y) - main.y];
  const east = (col: number) => (col + 0.5 - side / 2) * PIXEL_M + shiftE;
  const north = (row: number) => (side / 2 - row - 0.5) * PIXEL_M + shiftN;
  const walls = all.map((b) => {
    const turn = (b.northDeg * Math.PI) / 180;
    return { e: b.x - main.x, n: b.y - main.y, c: Math.cos(turn), s: Math.sin(turn), w: b.size[0] / 2 + 1, d: b.size[2] / 2 + 1 };
  });
  const high = new Float32Array(side * side);
  for (let row = 0; row < side; row++) {
    for (let col = 0; col < side; col++) {
      const k = (row * side + col) * 4;
      const height = bandOf(rgba[k] ?? 0, rgba[k + 1] ?? 0, rgba[k + 2] ?? 0);
      if (height === 0) continue;
      const [e, n] = [east(col), north(row)];
      const built = walls.some((b) => Math.abs((e - b.e) * b.c + (n - b.n) * b.s) < b.w && Math.abs((n - b.n) * b.c - (e - b.e) * b.s) < b.d);
      if (!built) high[row * side + col] = height;
    }
  }
  // a crown is highest in its middle; within one band the middle is what has the most of it around
  const reach = 3;
  const spots: { row: number; col: number; mean: number }[] = [];
  for (let row = 0; row < side; row++) {
    for (let col = 0; col < side; col++) {
      if (!high[row * side + col]) continue;
      let sum = 0;
      for (let i = -reach; i <= reach; i++) {
        for (let j = -reach; j <= reach; j++) if (row + i >= 0 && row + i < side && col + j >= 0 && col + j < side) sum += high[(row + i) * side + col + j] ?? 0;
      }
      const mean = sum / (2 * reach + 1) ** 2;
      // the edge of a crown, or a car, has less than half of it
      if (mean > (high[row * side + col] ?? 0) * 0.5) spots.push({ row, col, mean });
    }
  }
  spots.sort((a, b) => b.mean - a.mean);
  const trees: Grown[] = [];
  for (const { row, col } of spots) {
    const tree = { east: east(col), north: north(row), height: high[row * side + col] ?? 0 };
    if (Math.hypot(tree.east, tree.north) > (side / 2) * PIXEL_M) continue;
    if (trees.every((t) => Math.hypot(t.east - tree.east, t.north - tree.north) > 1.6 + t.height * 0.2)) trees.push(tree);
    if (trees.length === MOST) break;
  }
  return trees;
}

/** The picture's pixels, for readTrees; null when the map does not answer in `ms`: the house does not wait for its trees longer than that. */
export async function fetchMap(main: TileBuilding, radius: number, signal: AbortSignal, ms: number): Promise<ImageData | null> {
  const enough = new AbortController();
  const stop = () => { enough.abort(); };
  const timer = setTimeout(stop, ms);
  signal.addEventListener('abort', stop, { once: true });
  try {
    const answer = await fetch(mapUrl(main, radius), { signal: enough.signal });
    if (!answer.ok) return null;
    const picture = await createImageBitmap(await answer.blob());
    const side = pixels(radius);
    if (picture.width !== side || picture.height !== side + NAMED) return null;
    const canvas = document.createElement('canvas');
    Object.assign(canvas, { width: side, height: side });
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(picture, 0, 0);
    return ctx.getImageData(0, 0, side, side);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', stop);
  }
}
