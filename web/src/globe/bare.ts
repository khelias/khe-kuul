// The state's own 3D shape of a house, before the globe gives it windows, a door and snow: its walls and roofs as a line
// drawing. It is worked out here, pixel by pixel, so that the globe's own drawing is left in peace.
import { nines, type Nine } from '@khelias/geo/house/shape';
import type { TileBuilding } from '@khelias/geo/state/types';
import { VIEW } from './place.ts';

type Rgb = readonly [number, number, number];
const WALL: Rgb = [74, 88, 142];
const ROOF: Rgb = [116, 132, 190];
/** --brass */
const LINE: Rgb = [227, 179, 88];
/** How far the eye looks down on it, radians. */
const TIP = 0.4;
/** What is left free on each side, as a share of the picture. */
const MARGIN = 0.03;

interface Face { spots: Nine; n: readonly [number, number, number]; off: number; color: Rgb }

/** The picture's pixels, w by h, clear where the house is not; it stands turned by `quarter` degrees, as in the globe (sideOf). */
export function drawBare(b: TileBuilding, quarter: number, w: number, h: number): Uint8ClampedArray<ArrayBuffer> {
  const turn = VIEW + (quarter * Math.PI) / 180;
  const [c, s, ct, st] = [Math.cos(turn), Math.sin(turn), Math.cos(TIP), Math.sin(TIP)];
  // to the right, up and towards the eye
  const see = (x: number, y: number, z: number) => {
    const [right, near] = [x * c - z * s, x * s + z * c];
    return [right, y * ct - near * st, y * st + near * ct] as const;
  };
  const face = (color: Rgb) => (t: Nine): Face[] => {
    const [p, q, r] = [see(t[0], t[1], t[2]), see(t[3], t[4], t[5]), see(t[6], t[7], t[8])];
    const [u, v] = [[q[0] - p[0], q[1] - p[1], q[2] - p[2]], [r[0] - p[0], r[1] - p[1], r[2] - p[2]]] as const;
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]] as const;
    // seen from its edge it has no pixels
    const len = Math.hypot(...n) * Math.sign(n[2]);
    if (Math.abs(n[2]) < 1e-6) return [];
    const [nx, ny, nz] = [n[0] / len, n[1] / len, n[2] / len];
    return [{ spots: [...p, ...q, ...r], n: [nx, ny, nz], off: nx * p[0] + ny * p[1] + nz * p[2], color }];
  };
  const faces = [...nines([...b.walls, ...b.sokkel, ...b.fascia]).flatMap(face(WALL)), ...nines(b.roofs).flatMap(face(ROOF))];
  const along = (k: 0 | 1) => faces.flatMap(({ spots }) => [spots[k], spots[k + 3] ?? 0, spots[k + 6] ?? 0]).reduce(([from, to], v) => [Math.min(from, v), Math.max(to, v)] as const, [Infinity, -Infinity] as const);
  const [[left, right], [low, high]] = [along(0), along(1)];
  const scale = (1 - 2 * MARGIN) * Math.min(w / (right - left), h / (high - low));
  const [px, py] = [(x: number) => w / 2 + (x - (left + right) / 2) * scale, (y: number) => h / 2 - (y - (low + high) / 2) * scale];

  const depth = new Float32Array(w * h).fill(-Infinity);
  const which = new Int32Array(w * h).fill(-1);
  faces.forEach(({ spots, n, off }, i) => {
    const [x1, y1, x2, y2, x3, y3] = [px(spots[0]), py(spots[1]), px(spots[3]), py(spots[4]), px(spots[6]), py(spots[7])];
    // how near the face is to the eye, by the pixel
    const [across, down] = [-n[0] / n[2] / scale, n[1] / n[2] / scale];
    const from = (off - n[0] * ((left + right) / 2 - w / 2 / scale) - n[1] * ((low + high) / 2 + h / 2 / scale)) / n[2];
    const area = (x2 - x1) * (y3 - y1) - (x3 - x1) * (y2 - y1);
    for (let y = Math.max(0, Math.floor(Math.min(y1, y2, y3))); y <= Math.min(h - 1, Math.max(y1, y2, y3)); y++) {
      for (let x = Math.max(0, Math.floor(Math.min(x1, x2, x3))); x <= Math.min(w - 1, Math.max(x1, x2, x3)); x++) {
        const k2 = ((x - x1) * (y3 - y1) - (x3 - x1) * (y - y1)) / area;
        const k3 = ((x2 - x1) * (y - y1) - (x - x1) * (y2 - y1)) / area;
        if (k2 < -1e-3 || k3 < -1e-3 || k2 + k3 > 1.001) continue;
        const z = from + across * x + down * y;
        if (z <= (depth[y * w + x] ?? 0) + 1e-3) continue;
        depth[y * w + x] = z;
        which[y * w + x] = i;
      }
    }
  });

  /** Whether two pixels are of one flat face, which may be cut into many. */
  const level = (i: number, j: number) => {
    const [a, o] = [faces[i], faces[j]];
    return i === j || (!!a && !!o && a.color === o.color && a.n[0] * o.n[0] + a.n[1] * o.n[1] + a.n[2] * o.n[2] > 0.985 && Math.abs(a.off - o.off) < 0.25);
  };
  const out = new Uint8ClampedArray(w * h * 4);
  const thick = Math.max(1, Math.round(w / 420));
  const bytes = new Uint32Array(out.buffer);
  /** a colour as the picture holds it */
  const ink = (rgb: Rgb, light: number) => new Uint32Array(new Uint8ClampedArray([...rgb.map((v) => v * light), 255]).buffer)[0] ?? 0;
  // lit from the upper left
  const skins = faces.map(({ color, n }) => ink(color, 0.45 + 0.6 * Math.max(0, -0.45 * n[0] + 0.6 * n[1] + 0.66 * n[2])));
  const line = ink(LINE, 1);
  for (let k = 0; k < bytes.length; k++) bytes[k] = skins[which[k] ?? -1] ?? 0;
  for (let y = 0; y < h - 1; y++) {
    for (let x = 0; x < w - 1; x++) {
      const i = which[y * w + x] ?? -1;
      const beside = which[y * w + x + 1] ?? -1;
      const under = which[(y + 1) * w + x] ?? -1;
      if ((i === beside && i === under) || (level(i, beside) && level(i, under))) continue;
      for (let a = 0; a < thick; a++) for (let o = 0; o < thick; o++) if (x + a < w && y + o < h) bytes[(y + o) * w + x + a] = line;
    }
  }
  return out;
}
