// The Brandenburg Gate in Berlin from Pariser Platz, after photos and the ground plan of 1820: 20.3 m to the top of the attic,
// columns of 13.5 m, the middle way 5.65 m wide and the others 3.8 m. So that it is large enough to be seen in the glass, the
// quadriga is half as large again as the real one, and the two gatehouses are a third shorter and stand nearer.
import type { Triple } from '@khelias/geo/house/parts';
import type { Bit, Block, Blueprint, Opening } from '../web/src/globe/handmade/blueprint.ts';

const [STONE, PALE, SHADE] = ['#f2e3c2', '#fff3d8', '#cdb88f'];
const [COPPER, BRONZE, DARK] = ['#9fd0be', '#6fa896', '#5f9f8d'];

const box = (of: string, at: Triple, size: Triple, tip?: number): Bit => ({ of, at, size, ...(tip !== undefined && { tip }) });
const pipe = (of: string, at: Triple, wide: number, high: number): Bit => ({ of, at, size: [wide, high, wide], round: true });
/** What a floodlight is on. */
const glow = (of: string, at: Triple, size: Triple, tip?: number): Bit => ({ ...box(of, at, size, tip), shines: true });
const tube = (of: string, at: Triple, wide: number, high: number): Bit => ({ ...pipe(of, at, wide, high), shines: true });
const both = (make: (s: 1 | -1) => readonly Bit[]): Bit[] => ([-1, 1] as const).flatMap(make);

/** A column from the ground to `high`: its foot, its shaft and what it carries the beam with. */
const column = (x: number, z: number, high: number, wide: number): Bit[] => [
  pipe(PALE, [x, 0.25, z], wide * 1.3, 0.5), pipe(STONE, [x, high / 2, z], wide, high),
  pipe(PALE, [x, high - wide * 0.4, z], wide * 1.22, wide * 0.3), box(PALE, [x, high - wide * 0.13, z], [wide * 1.35, wide * 0.26, wide * 1.35]),
];

/** The columns' places across: between them the ways through, the middle one wider. */
const AXES = [3.7, 9.25, 14.8];
/** Light that fades on its way up a wall. */
const LIGHT = ['#eeb873', '#d8a263', '#bf8c54', '#a47746', '#8a633b'];
/** The ways through, middle and width. */
const WAYS = [[-12.02, 3.95], [-6.47, 3.95], [0, 5.8], [6.47, 3.95], [12.02, 3.95]] as const;
/** The same light on the snow of the square, paler with every step from the gate until it is the snow's own: colour, from and to. */
const SQUARE = [['#b08c6c', 3.7, 5.4], ['#a88f7e', 5.4, 7.2], ['#a29496', 7.2, 9], ['#a09cb0', 9, 11], ['#a4a7c6', 11, 13.2], ['#aab2d3', 13.2, 19.4]] as const;
const gate: readonly Bit[] = [
  // the square and the ways: the ground between the blocks is drawn as dark as under a house
  box('snow', [0, 0.2, 7.2], [57.4, 0.44, 25.4]),
  ...both((s) => AXES.flatMap((x) => [...column(s * x, 4.5, 13.5, 1.75), ...column(s * x, -4.5, 13.5, 1.75)])),
  // what of that light lies on the snow in the ways and before them
  ...WAYS.map(([x, wide]) => glow('#b98a5e', [x, 0.43, -0.6], [wide, 0.05, 8.6])),
  ...SQUARE.map(([of, from, to], i) => glow(of, [0, 0.43, (from + to) / 2], [32.4 + i, 0.05, to - from])),
  // the ceiling of the ways, the beam's band and its triglyphs, and the cornice with snow on it
  box(SHADE, [0, 13.65, 0], [32.2, 0.3, 10.8]),
  ...both((s) => [
    ...both((e) => [box(PALE, [e * 8.125, 14.75, s * 5.45], [16.25, 0.25, 0.2])]),
    ...Array.from({ length: 23 }, (_, i) => box(SHADE, [-15.4 + 1.4 * i, 15.65, s * 5.43], [0.55, 1.3, 0.16])),
    ...Array.from({ length: 7 }, (_, i) => box(SHADE, [s * 16.23, 15.65, -4.2 + 1.4 * i], [0.16, 1.3, 0.55])),
  ]),
  ...both((s) => [box(PALE, [s * 8.5, 16.75, 0], [17, 0.6, 12.4]), box('snow', [s * 8.525, 17.15, 0], [17.05, 0.22, 12.5])]),
  // the attic's upper edge, its relief, and the steps to the quadriga
  ...both((s) => [box(PALE, [s * 7.95, 19.45, 0], [15.9, 0.35, 10])]),
  box(SHADE, [0, 18.5, 5.02], [8.2, 1.5, 0.12]), ...Array.from({ length: 9 }, (_, i) => box(PALE, [-3.6 + 0.9 * i, 18.45, 5.1], [0.4, 1.1 + 0.2 * (i % 2), 0.14])),
  // light from below on both sides of the walls between the ways, and the lamps in these
  ...both((s) => AXES.flatMap((x) => [-1, 1].flatMap((side) => LIGHT.map((of, i) => glow(of, [s * x + side * 0.77, 2.05 + 2.3 * i, 0], [0.06, 2.3, 6.8]))))),
  ...[-12, -6.5, 0, 6.5, 12].flatMap((x) => [box(DARK, [x, 12.6, 0], [0.12, 1.8, 0.12]), box('lit', [x, 11.4, 0], [0.8, 1.1, 0.8])]),
];

/** One of the four horses, looking the viewer's way. */
const horse = (x: number, z: number, lifted: 1 | -1): Bit[] => [
  glow(BRONZE, [x, 22.55, z], [0.95, 1.15, 2.5]), glow(BRONZE, [x, 23.55, z + 1.4], [0.6, 1.9, 0.85], 0.45), glow(BRONZE, [x, 24.35, z + 2], [0.5, 0.6, 1.25], 0.55),
  box(DARK, [x, 23.75, z + 0.95], [0.2, 1.7, 0.3], 0.45), box(DARK, [x, 22.3, z - 1.4], [0.25, 1.3, 0.3], 0.3),
  ...([[0.3, 1], [-0.3, 1], [0.3, -1], [-0.3, -1]] as const).map(([aside, end]) => (end === 1 && aside * lifted > 0
    ? glow(BRONZE, [x + aside, 21.95, z + 1.5], [0.28, 0.32, 1], 0.3)
    : glow(BRONZE, [x + aside, 21.3, z + end], [0.28, 1.6, 0.32]))),
];
const quadriga: readonly Bit[] = [
  ...horse(-3.3, 1.5, 1), ...horse(-1.15, 1.9, -1), ...horse(1.15, 1.9, 1), ...horse(3.3, 1.5, -1),
  // the chariot with its wheels, and the goddess in it with her wings and the staff
  box(DARK, [0, 22, -1.9], [2.1, 1.7, 1.7]), glow(BRONZE, [0, 22.9, -1.1], [2.4, 0.3, 0.3]),
  ...both((s) => [box(DARK, [s * 1.25, 21.35, -1.9], [0.2, 1.5, 1.5]), glow(BRONZE, [s * 0.85, 24.6, -2.4], [0.65, 2.7, 0.25], -0.15)]),
  tube(BRONZE, [0, 23.7, -1.9], 1.15, 2.2), tube(BRONZE, [0, 25, -1.9], 0.85, 0.9), tube(BRONZE, [0, 25.8, -1.9], 0.6, 0.75),
  pipe(DARK, [0.75, 25, -1.4], 0.16, 4.4), glow(BRONZE, [0.75, 27.3, -1.4], [1.1, 1.1, 0.2]), box(DARK, [0.75, 27.3, -1.28], [0.5, 0.5, 0.1]),
  glow(BRONZE, [0.75, 28.3, -1.4], [0.35, 0.9, 0.35]), glow(BRONZE, [0.75, 28.6, -1.4], [1.9, 0.45, 0.18]),
];

/** The gatehouses: a temple on each side of the square, and the low wing between it and the gate. */
const houses: readonly Bit[] = both((s) => [
  ...[20.2, 22.9, 26, 28.7].flatMap((x) => column(s * x, 19.6, 7.3, 1)), ...[16.3, 13, 9.7].flatMap((z) => column(s * 20.2, z, 7.3, 1)),
  ...[17.5, 20.6].flatMap((x) => column(s * x, 3.6, 7.3, 0.9)),
  box(SHADE, [s * 24.45, 7.4, 14.4], [9.7, 0.2, 11.7]), box(PALE, [s * 24.45, 8.6, 14.4], [10.3, 0.3, 12.3]), box(PALE, [s * 24.45, 0.25, 14.4], [10.4, 0.5, 12.4]),
  box(SHADE, [s * 24.45, 9.25, 20.27], [5, 0.7, 0.08]),
  box(SHADE, [s * 22, 7.45, 1.2], [11.8, 0.2, 6.2]), box(COPPER, [s * 22, 8.25, 1.2], [12, 0.2, 6.4]),
  // the door between the columns
  box(DARK, [s * 24.45, 1.6, 18.04], [1.5, 3.1, 0.12]), box('lit', [s * 24.45, 3.6, 18.04], [1.5, 0.7, 0.14]),
]);

const blocks: readonly Block[] = [
  // between each pair of columns stands a wall
  ...([-1, 1] as const).flatMap((s): Block[] => [
    ...AXES.map((x): Block => ({ x: [s * x - 0.75, s * x + 0.75], z: [-3.7, 3.7], high: 13.6, color: STONE, finish: 'plaster', covered: true })),
    { x: s > 0 ? [21.8, 29] : [-29, -21.8], z: [9.4, 18], high: 7.4, color: STONE, finish: 'plaster', covered: true },
    { x: s > 0 ? [19.6, 29.3] : [-29.3, -19.6], z: [8.6, 20.2], low: 7.4, high: 8.6, ridge: { along: 'z', high: 10.6 }, color: STONE, finish: 'plaster' },
    { x: s > 0 ? [16, 28] : [-28, -16], z: [-2, 2.4], high: 7.4, color: STONE, finish: 'plaster', covered: true },
    { x: s > 0 ? [16.2, 27.8] : [-27.8, -16.2], z: [-1.8, 4.2], low: 7.4, high: 8.3, color: STONE, finish: 'plaster' },
  ]),
  { x: [-16.15, 16.15], z: [-5.35, 5.35], low: 13.6, high: 16.6, color: STONE, finish: 'plaster', covered: true },
  { x: [-15.6, 15.6], z: [-4.7, 4.7], low: 17, high: 19.5, color: STONE, finish: 'plaster' },
  { x: [-4.8, 4.8], z: [-4.95, 4.95], low: 17, high: 20.3, color: PALE, finish: 'plaster' },
];

const panes: readonly Opening[] = ([-1, 1] as const).flatMap((s): Opening[] => [
  ...[13, 16.2].map((z) => ({ x: s * 21.8, y: 3.4, z, nx: -s, nz: 0, lit: true })),
  { x: s * 24.45, y: 5.6, z: 18, nx: 0, nz: 1, lit: true },
  { x: s * 24, y: 4, z: 2.4, nx: 0, nz: 1, lit: s > 0 },
  ...[11.4, 14.4].map((z) => ({ x: s * 29, y: 3.6, z, nx: s, nz: 0, lit: z < 12 })),
]);

/** What a link has for it, for ever. */
export const name = 'brandenburg';
export const blueprint: Blueprint = {
  v: 2,
  // each colour of light comes on at a time that the seed gives (dress.ts): with this one the square is first, then the walls from
  // their feet up, and the quadriga. Another number or order of lit windows or colours needs another seed
  seed: 'berlin 41859141',
  middle: [0, 7],
  turn: -13,
  radius: 38.5,
  blocks,
  pane: { width: 1.3, height: 1.9 },
  panes,
  bits: [...gate, ...quadriga, ...houses],
  // nothing smokes there: what would, stays under the ground
  mouth: [0, -9, 7],
};
