// The Mamma food factory at Kalevi, Rapla, after its own photo of 2009 and the state's shape: the red office with its glass
// corner, the silver hall, the pipe bridge and the boiler house with its black chimney. The hall is a third shorter than the
// real one and the boiler house 5 m nearer, so that the rest is large enough to be seen in the glass.
import type { Triple } from '@khelias/geo/house/parts';
import type { Bit, Blueprint, Opening } from '../web/src/globe/handmade/blueprint.ts';

const [RED, SILVER, PALE] = ['#ff2f2a', '#dfe6ee', '#eef1f5'];
const [BLACK, FRAME, STEEL, WHITE] = ['#23262c', '#17191e', '#c9d0d8', '#f4f6fa'];

const box = (of: string, at: Triple, size: Triple, tip?: number): Bit => ({ of, at, size, ...(tip !== undefined && { tip }) });
const pipe = (of: string, at: Triple, wide: number, high: number): Bit => ({ of, at, size: [wide, high, wide], round: true });
const row = (n: number, make: (i: number) => Bit | readonly Bit[]): Bit[] => Array.from({ length: n }, (_, i) => make(i)).flat();

/** The two ways that are seen: along the hall's long side, and the office's front. */
const [NORTH, WEST] = [{ nx: 0, nz: -1 }, { nx: -1, nz: 0 }];
const panes: readonly Opening[] = [
  ...[0, 1, 2, 3, 4, 5].map((i) => ({ x: -46.2 + 2.75 * i, y: 6.5, z: -24, ...NORTH, lit: i === 1 || i === 4 })),
  { x: -52, y: 6.5, z: -17, ...WEST },
  ...[0, 1, 2, 3, 4].map((i) => ({ x: -52, y: 6.5, z: -13.4 + 2.75 * i, ...WEST, lit: i === 0 || i === 3 })),
  ...[2, 5, 8, 11].map((z) => ({ x: -37.5, y: 6.6, z, ...WEST, lit: z === 5 })),
  ...[-24, -21.4, -12, -9.4, 4, 6.6].map((x) => ({ x, y: 1.9, z: -24, ...NORTH, lit: x < -20 })),
];

const corner: readonly Bit[] = [
  box('lit', [-49.7, 4.6, -24.06], [4.5, 7.6, 0.1]), box('lit', [-52.06, 4.6, -21.7], [0.1, 7.6, 4.5]),
  ...[-51.9, -49.7, -47.5].map((x) => box(FRAME, [x, 4.6, -24.16], [0.22, 7.8, 0.14])),
  ...[-23.9, -21.7, -19.5].map((z) => box(FRAME, [-52.16, 4.6, z], [0.14, 7.8, 0.22])),
  ...[0.8, 3.3, 5.9, 8.4].flatMap((y) => [box(FRAME, [-49.7, y, -24.16], [4.6, 0.2, 0.14]), box(FRAME, [-52.16, y, -21.7], [0.14, 0.2, 4.6])]),
];
const groundFloor: readonly Bit[] = [
  box('glass', [-52.06, 1.9, -9.6], [0.1, 2.9, 17.6]), box('lit', [-52.1, 1.8, -15.2], [0.1, 2.5, 3.2]), box('lit', [-52.1, 1.8, -4.6], [0.1, 2.5, 2.6]),
  ...row(9, (i) => box(FRAME, [-52.16, 1.9, -18.4 + 2.2 * i], [0.14, 2.9, 0.18])),
  box('glass', [-39, 1.9, -24.06], [14, 2.4, 0.1]), box('lit', [-42.5, 1.9, -24.1], [3, 2.1, 0.1]),
  ...row(7, (i) => box(FRAME, [-46 + 2.33 * i, 1.9, -24.16], [0.18, 2.5, 0.14])),
  // the roof over the way in
  box(FRAME, [-53.6, 3.8, -14.4], [3.4, 0.35, 9]), box('snow', [-53.6, 4.1, -14.4], [3.5, 0.3, 9.1]),
  ...[-18.6, -10.2].map((z) => box(STEEL, [-55, 1.9, z], [0.25, 3.8, 0.25])),
  // the gates of the low part
  ...[16.6, 21.2].map((z) => box(STEEL, [-47.06, 1.9, z], [0.12, 3.5, 3.2])),
];
const hall: readonly Bit[] = [
  ...row(8, (i) => box(STEEL, [-22 + 6 * i, 5.3, -24.06], [0.28, 10.5, 0.12])),
  ...([[-22, -12], [-10, -4], [4, -14], [14, 4], [-4, 12]] as const).flatMap(([x, z]) => [box(STEEL, [x, 12, z], [3.4, 2, 2.4]), box('snow', [x, 13.15, z], [3.6, 0.35, 2.6])]),
];
const boilers: readonly Bit[] = [
  ...([[-45.6, 3.6], [-52.2, 5], [-61.6, 8]] as const).flatMap(([x, a]) => [
    box(RED, [x, 2.7, 30.94], [a, 3.2, 0.12]), box('lit', [x + a * 0.12, 2.9, 30.86], [a * 0.62, 2, 0.1]), box(FRAME, [x + a * 0.12, 2.9, 30.8], [0.14, 2, 0.1]),
  ]),
  box(RED, [-68.06, 2, 34.5], [0.12, 3.6, 2.2]), box('glass', [-68.06, 3.2, 39.8], [0.12, 2.6, 4]),
  ...[5.3, 5.8].map((y) => box(STEEL, [-52, y, 30.5], [19, 0.3, 0.3])),
  pipe(BLACK, [-63, 11.5, 46], 2.3, 23), ...[8, 15, 22.6].map((y) => pipe(FRAME, [-63, y, 46], 2.7, 0.4)),
];
const bridge: readonly Bit[] = [
  ...[-43.4, -40.4].flatMap((x) => [
    ...[6.6, 9.4].map((y) => box(WHITE, [x, y, 27.6], [0.35, 0.35, 15])),
    ...row(5, (i) => [box(WHITE, [x, 8, 21.4 + 3.1 * i], [0.2, 2.8, 0.2]), box(WHITE, [x, 8, 22.9 + 3.1 * i], [0.18, 4.1, 0.18], i % 2 ? 0.83 : -0.83)]),
    ...[26, 29.6].map((z) => box(WHITE, [x, 3.3, z], [0.3, 6.6, 0.3])),
  ]),
  box(STEEL, [-41.9, 7.2, 27.6], [1.8, 0.8, 15]), box('snow', [-41.9, 9.7, 27.6], [3.4, 0.3, 15]),
];
const flagpoles = row(3, (i) => box(WHITE, [-57.5 - 0.4 * i, 6.5, -28 + 3.4 * i], [0.24, 13, 0.24]));

/** What a link has for it, for ever. */
export const name = 'mamma';
export const blueprint: Blueprint = {
  v: 1,
  ehr: '120560840',
  seed: '5767202',
  middle: [-21, 10],
  turn: -149,
  radius: 74.4,
  blocks: [
    { x: [-28, 26], z: [-24, 24], high: 10.7, color: SILVER },
    { x: [-52, -28], z: [-24, 0], high: 9.2, color: RED },
    { x: [-37.5, -28], z: [0, 24], high: 8.7, color: RED },
    { x: [-47, -37.5], z: [14, 24], high: 5.2, color: RED },
    { x: [-68, -41], z: [31, 44], high: 7, color: PALE },
  ],
  pane: { width: 2.35, height: 1.55 },
  panes,
  bits: [...corner, ...groundFloor, ...hall, ...boilers, ...bridge, ...flagpoles],
  mouth: [-63, 23.4, 46],
};
