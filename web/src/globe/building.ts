import * as THREE from 'three';
import {
  alongEaves, chimneyOf, cornersOf, doorsOf, eavesOf, isSmall, nines, overhang, roofEdges, same, standing, storeyOf, wallsOf, windowKind, windowsOf, NO_CHANGES, USUAL, WINDOWS,
  type Changes, type DoorSpot, type Fittings, type OnWall, type Segment, type WindowKind, type WindowSpot,
} from '@khelias/geo/house/shape';
import type { Opened } from '@khelias/geo/house/canopy';
import type { Side } from '@khelias/geo/house/front';
import { homeAt, homeDoors, rowOf, type Row } from '@khelias/geo/house/row';
import type { Finish, Kit } from './kit.ts';
import type { Kept } from './link.ts';
import { flat, many, wallGeometry, type Part } from '@khelias/geo/house/parts';
import { PANES, paneFor, type Pane } from './panes.ts';
import { facing, type Door, type PlacedBuilding } from './place.ts';
import { seeded } from '@khelias/geo/house/random';
import { NO_FACTS, type HouseFacts } from '@khelias/geo/house/register';
import { buildDoor, doorWidth } from './door.ts';
import { DOORS, FRAMES, PAINTS, styleOf, WALLS, type Chosen } from './styles.ts';

/** Metres that one picture of a finish covers, across and up. */
export const REPEAT: Record<Finish, readonly [number, number]> = { wood: [3.2, 1.2], upright: [3.2, 2.4], log: [3.6, 1.35], brick: [2, 1.2], plaster: [4, 4], stone: [3, 3], limestone: [7, 3.2] };

/** The snow on a roof: every face that is not steep, lifted, with a white rim along the outer edges. */
function snowOnRoof(roofs: number[], edges: readonly Segment[], depth: number): { snow: number[]; rim: number[]; bend: number[]; steep: number[] } {
  const snow: number[] = [];
  const rim: number[] = [];
  const bend: number[] = [];
  const steep: number[] = [];
  for (const t of nines(roofs)) {
    const [ux, uy, uz, wx, wy, wz] = [t[3] - t[0], t[4] - t[1], t[5] - t[2], t[6] - t[0], t[7] - t[1], t[8] - t[2]];
    const n = [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx] as const;
    if (Math.abs(n[1]) / Math.hypot(...n) > 0.5) snow.push(...t.map((v, k) => (k % 3 === 1 ? v + depth : v)));
    else steep.push(...t);
  }
  for (const [x1, y1, z1, x2, y2, z2] of edges) {
    if (Math.abs(y2 - y1) > 1.7 * Math.hypot(x2 - x1, z2 - z1)) continue;
    rim.push(x1, y1, z1, x2, y2, z2, x2, y2 + depth, z2, x1, y1, z1, x2, y2 + depth, z2, x1, y1 + depth, z1);
    // lit as if it were round: it looks outward at its foot and up at its top
    const len = Math.hypot(x2 - x1, z2 - z1) || 1;
    let [nx, nz] = [(z2 - z1) / len, -(x2 - x1) / len];
    if (nx * (x1 + x2) + nz * (z1 + z2) < 0) [nx, nz] = [-nx, -nz];
    const [foot, top] = [[nx * 0.95, -0.3, nz * 0.95], [nx * 0.35, 0.94, nz * 0.35]] as const;
    bend.push(...foot, ...foot, ...top, ...foot, ...top, ...top);
  }
  return { snow, rim, bend, steep };
}

/** The roof with its snow, `solid` puts each part of it on the house; gives back the edges that reach out over the walls. */
export function layRoof(solid: (g: THREE.BufferGeometry, mat: THREE.Material) => unknown, bare: number[], depth: number, kit: Kit): readonly Segment[] {
  // the tiles' sloped roofs already reach out over the walls, the level ones and the register's outline hardly do
  const ends = roofEdges(bare);
  const { tris, edges } = overhang(bare, ends, 0.05, 0.3);
  const roofs = [...bare, ...tris];
  const { snow, rim, bend, steep } = snowOnRoof(roofs, [...edges, ...ends], depth);
  if (snow.length > 0) solid(flat(snow), kit.snow);
  if (rim.length > 0) {
    const g = flat(rim);
    g.setAttribute('normal', new THREE.Float32BufferAttribute(bend, 3));
    solid(g, kit.snow);
  }
  // the boards under the snow, seen from below
  solid(flat(roofs.map((v, i) => (i % 3 === 1 ? v - 0.05 : v))), kit.boards);
  if (steep.length > 0) solid(flat(steep), kit.steep);
  return edges;
}

const shine = new THREE.Color();

export interface House {
  group: THREE.Group;
  /** its walls alone, for finding what a finger is on */
  shell: THREE.Mesh | null;
  /** its doors are the front door, those of `Changes.doors`, then the other homes' */
  fittings: Fittings & { row: Row | null };
  /** what its walls, windows and door are, chosen by hand or not */
  style: Chosen;
  /** the chimney's mouth in the scene's metres, where smoke comes out */
  smoke: [number, number, number] | null;
  door: Door | null;
  paint(color: string): void;
  /** Draws a line round one of its doors, 0 the front door, or round the window in this place; round none with null. */
  mark(which: number | OnWall | null): void;
  /** Lights the windows one after another as `k` goes from 0 to 1. */
  light(k: number): void;
}

/** An empty house at its place, and what builds it: parts in its own metres, and the lights that come on one after another. */
export function startHouse(p: PlacedBuilding, { keep }: Kit) {
  const group = new THREE.Group();
  group.position.set(p.x, 0, p.z);
  group.rotation.y = p.turn;
  const [ct, st] = [Math.cos(p.turn), Math.sin(p.turn)];
  const toScene = (x: number, z: number) => [p.x + x * ct + z * st, p.z - x * st + z * ct] as const;

  const solid = (g: THREE.BufferGeometry, mat: THREE.Material) => {
    const mesh = new THREE.Mesh(keep(g), mat);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const put = (geom: THREE.BufferGeometry, mat: THREE.Material, parts: readonly Part[], shadow = false) => many(group, keep, geom, mat, parts, shadow);
  /** A part on a wall: `out` metres out of it, `aside` to the right, `up` from the spot. */
  const on = (w: OnWall, size: Part['size'], out: number, up = 0, aside = 0): Part => ({
    at: [w.x + w.nx * out + w.nz * aside, w.y + up, w.z + w.nz * out - w.nx * aside],
    size,
    turn: Math.atan2(w.nx, w.nz),
  });
  let shining = -1;
  const switches: { mesh: THREE.InstancedMesh; at: number[] }[] = [];
  const lamplight = (geom: THREE.BufferGeometry, mat: THREE.Material, some: readonly { at: number }[], parts: readonly Part[]) => {
    const mesh = put(geom, mat, parts);
    if (mesh) switches.push({ mesh, at: some.map((l) => l.at) });
  };
  const light = (k: number) => {
    if (k === shining) return;
    shining = k;
    for (const { mesh, at } of switches) {
      at.forEach((start, i) => { mesh.setColorAt(i, shine.setScalar(Math.min(1, Math.max(0, (k * 1.12 - start) / 0.12)) * 0.93 + 0.07)); });
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  };
  return { group, ct, st, toScene, solid, put, on, lamplight, light };
}

/** A lit window, what is seen in it, and when it comes on. */
export interface Lamp { w: WindowSpot; pane: Pane; at: number }
export function layWindows(
  { put, on, lamplight }: Pick<ReturnType<typeof startHouse>, 'put' | 'on' | 'lamplight'>, kit: Kit, frame: THREE.Material,
  windows: readonly WindowSpot[], lamps: readonly Lamp[], kind: Pick<WindowKind, 'width' | 'height' | 'posts' | 'rails' | 'floor'>,
): void {
  // the glass, a little smaller than the window that the wall has room for; what is seen in it stands in its
  // widest light, and a narrow one beside that has a curtain
  const [glassW, glassH] = [kind.width - 0.13, kind.height - 0.15];
  const split = kind.posts.length === 1 && (kind.posts[0] || kind.floor) ? ((kind.posts[0] ?? 0) + 0.5) * glassW : glassW;
  const main = (w: OnWall) => on(w, [split, glassH, 0.05], 0.08, 0, (split - glassW) / 2);
  put(kit.box, frame, windows.flatMap((w) => [
    on(w, [glassW + 0.28, glassH + 0.3, 0.1], 0.03),
    ...kind.posts.map((k) => on(w, [0.07, glassH, 0.1], 0.08, 0, k * glassW)),
    ...kind.rails.map((k) => on(w, [glassW, 0.07, 0.1], 0.08, k * glassH)),
  ]));
  put(kit.box, kit.dark, windows.filter((w) => !w.lit).map((w) => on(w, [glassW, glassH, 0.05], 0.08)));
  // every lit window comes on by itself: its picture, its glow and its light on the snow together
  for (const seen of PANES) {
    const some = lamps.filter((l) => l.pane === seen);
    lamplight(kit.box, kit.pane(seen), some, some.map(({ w }) => main(w)));
  }
  if (split < glassW) lamplight(kit.box, kit.pane('curtains'), lamps, lamps.map(({ w }) => on(w, [glassW - split, glassH, 0.05], 0.08, 0, split / 2)));
  if (!kind.floor) put(kit.box, kit.snow, windows.map((w) => on(w, [glassW + 0.38, 0.13, 0.26], 0.13, -glassH / 2 - 0.17)));
  lamplight(kit.square, kit.glow, lamps, lamps.map(({ w }) => on(w, [4.2, 4.2, 1], 0.3)));
  const onGround = lamps.filter(({ w }) => w.ground);
  lamplight(
    kit.square, kit.pool, onGround,
    onGround.map(({ w }) => ({ at: [w.x + w.nx * 1.7, 0.16, w.z + w.nz * 1.7], size: [5.4, 5.4, 1], tip: -Math.PI / 2 })),
  );
}

/** `chosen` is the one the globe is about: only it has doors, a chimney, icicles and lights. */
export function buildHouse(
  p: PlacedBuilding, facts: HouseFacts, color: string, kit: Kit, chosen = true, changes: Changes = NO_CHANGES,
  opened: Opened = { building: p.building, posts: [], beams: [] }, { homes = 0, rowLeft, lit: own }: Pick<Kept, 'homes' | 'rowLeft' | 'lit'> = {},
): House {
  const { building: b, posts, beams } = opened;
  const { keep } = kit;
  const start = startHouse(p, kit);
  const { group, ct, st, toScene, solid, put, on } = start;

  const small = isSmall(b);
  const style = styleOf(b, facts, changes.style);
  const finish = WALLS[style.wall] ?? 'wood';
  const frame = kit.paint(FRAMES[style.frame] ?? FRAMES[0]);
  const wallMat = keep(
    new THREE.MeshStandardMaterial({ color, map: kit.finish(finish), envMapIntensity: 0.6, roughness: 0.92, side: THREE.DoubleSide }),
  );
  const shell = solid(wallGeometry(b.walls, REPEAT[finish]), wallMat);
  if (b.sokkel.length > 0) solid(flat(b.sokkel), kit.edge);
  // what closes the gap under a roof drawn from the register's outline
  if (b.fascia.length > 0) solid(flat(b.fascia), kit.edge);
  const edges = layRoof(solid, b.roofs, small ? 0.24 : 0.35, kit);

  const walls = wallsOf(b);
  // the front door first
  const looks = [{ kind: style.door, paint: style.paint }, ...changes.doors].map((d) => ({ kind: DOORS[d.kind] ?? 'panel', paint: PAINTS[d.paint] ?? PAINTS[0] }));
  const byHand = chosen ? doorsOf(walls, changes, ...facing(p.turn), looks.map((l) => doorWidth(l.kind))) : [];
  // as place.ts turns it: the side in front looks to the viewer
  const row = chosen ? rowOf(p.building, walls, (((Math.round((-p.turn * 2) / Math.PI) % 4) + 4) % 4) as Side, homes, rowLeft) : null;
  const doors = [...byHand, ...(row ? homeDoors(walls, row, standing(byHand), looks[0] && doorWidth(looks[0].kind)) : [])];
  // a link may have no front door that fits: then the next one has the path
  const [door, ...more] = standing(doors);
  // the windows stay where the house's year puts them, also when they are of another kind
  const kind = { ...(WINDOWS[style.panes] ?? USUAL), step: windowKind(facts.year).step };
  const was = b === p.building ? walls : wallsOf(p.building);
  const storey = storeyOf(eavesOf(was), facts.floors);
  const usual = windowsOf(b, walls, storey, standing(doors), kind, changes, was);
  const [mine] = doors;
  const atHome = own === 'home' && row && mine ? (w: OnWall) => homeAt(row, w) === homeAt(row, mine) : null;
  const told = (w: OnWall) => Array.isArray(own) && own.some((o) => same(o, w, 0.6, 0.6));
  // where none of the told ones is there any more the house does not go dark
  const alight = atHome ?? (usual.some(told) ? told : null);
  const windows = alight ? usual.map((w) => ({ ...w, lit: alight(w) })) : usual;
  const lamps = windows.filter((w) => w.lit).map((w) => {
    // by its own place, so that a window taken away leaves the others as they are
    const own = seeded(`light ${b.etak} ${[w.x, w.y, w.z].map((v) => v.toFixed(1)).join(' ')}`);
    return { w, pane: chosen ? paneFor(own()) : ('curtains'), at: own() };
  });
  for (const each of new Set(windows.map((w) => w.own ?? kind))) {
    const mine = (w: WindowSpot) => (w.own ?? kind) === each;
    layWindows(start, kit, frame, windows.filter(mine), lamps.filter((l) => mine(l.w)), each);
  }
  if (finish === 'wood' || finish === 'upright') {
    put(kit.box, frame, cornersOf(walls).map((c) => on(c, [0.2, c.height, 0.08], 0.03, c.height / 2)), true);
  }

  // what holds a roof that has no walls under it
  put(kit.box, frame, posts.map(([x, y, z]) => ({ at: [x, y / 2, z], size: [0.16, y, 0.16] })), true);
  put(kit.box, frame, beams.map(({ a, b: e, nx, nz, length }) => ({
    at: [(a[0] + e[0]) / 2 - nx * 0.1, (a[1] + e[1]) / 2 - 0.16, (a[2] + e[2]) / 2 - nz * 0.1], size: [Math.hypot(length, e[1] - a[1]), 0.3, 0.12],
    turn: Math.atan2(nx, nz), lean: Math.atan2(e[1] - a[1], length),
  })), true);

  if (chosen && small) {
    const random = seeded(`ice ${b.etak}`);
    put(
      kit.cone, kit.ice,
      alongEaves(edges, 0.42).filter(() => random() < 0.55).map(([x, y, z]) => {
        const len = 0.18 + 0.5 * random() ** 2;
        return { at: [x, y - 0.16 - len / 2, z], size: [0.05, len, 0.05], tip: Math.PI };
      }),
    );
    put(kit.bead, kit.bulb, alongEaves(edges, 0.95).map(([x, y, z]) => ({ at: [x, y - 0.1, z], size: [0.085, 0.085, 0.085] })));
  }

  doors.forEach((d, i) => {
    // the other homes' doors are like one's own
    const [look, home] = [looks[i] ?? looks[0], i >= byHand.length];
    // a new door had a dark surround before frames had a colour, and has it still beside the first one
    if (!d || !look) return;
    buildDoor(d, look.kind, look.paint, look.kind === 'modern' && style.frame === 0 ? kit.edge : frame, kit, put, on, i === 0 || home, !home || !atHome);
    if (i > 0 || look.kind === 'modern') return;
    const wreath = new THREE.Mesh(keep(new THREE.TorusGeometry(0.2, 0.065, 8, 20)), kit.green);
    wreath.position.set(d.x + d.nx * 0.2, 1.38, d.z + d.nz * 0.2);
    wreath.rotation.y = Math.atan2(d.nx, d.nz);
    group.add(wreath);
  });

  const chimney = chosen ? chimneyOf(b, facts) : null;
  if (chimney) {
    const [x, y, z] = chimney;
    if (style.chimney === 'pipe') {
      put(kit.box, kit.steel, [{ at: [x, y, z], size: [0.34, 2, 0.34] }, { at: [x, y + 1.08, z], size: [0.56, 0.06, 0.56] }], true);
      put(kit.box, kit.snow, [{ at: [x, y + 1.15, z], size: [0.5, 0.1, 0.5] }], true);
    } else {
      put(kit.box, style.chimney === 'white' ? kit.white : kit.brick, [{ at: [x, y, z], size: [0.75, 2.2, 0.75] }], true);
      // a course of brick stands out under its top
      put(kit.box, kit.brick, [{ at: [x, y + 0.92, z], size: [0.88, 0.16, 0.88] }], true);
      put(kit.box, kit.snow, [{ at: [x, y + 1.17, z], size: [0.9, 0.18, 0.9] }], true);
    }
  }

  const seen = (d: OnWall): Door => {
    const [x, z] = toScene(d.x, d.z);
    return { x, z, nx: d.nx * ct + d.nz * st, nz: -d.nx * st + d.nz * ct };
  };
  const lines = new Map<DoorSpot | WindowSpot, THREE.InstancedMesh | null>();
  const [mouthX, mouthZ] = chimney ? toScene(chimney[0], chimney[2]) : [0, 0];
  return {
    group,
    shell,
    fittings: { walls, doors, windows, storey, kind, row },
    style,
    smoke: chimney && [mouthX, chimney[1] + 1.3, mouthZ],
    door: door ? { ...seen(door), others: more.map(seen) } : null,
    mark(which) {
      const d = typeof which === 'number' ? doors[which] : which && windows.find((w) => same(w, which, 0.6, 0.6));
      for (const [what, line] of lines) if (line) line.visible = what === d;
      if (!d || lines.has(d)) return;
      // a door's spot is on the ground, a window's in its middle
      const size = 'lit' in d ? (d.own ?? kind) : null;
      const [w, low, high, thick] = size ? [size.width + 0.25, -size.height / 2 - 0.1, size.height / 2 + 0.1, 0.09] : [('width' in d ? d.width : 0) + 0.62, 0.3, 2.62, 0.09];
      lines.set(d, put(kit.box, kit.mark, [
        on(d, [w, thick, thick], 0.2, high), on(d, [w, thick, thick], 0.2, low),
        on(d, [thick, high - low, thick], 0.2, (high + low) / 2, w / 2), on(d, [thick, high - low, thick], 0.2, (high + low) / 2, -w / 2),
      ]));
    },
    light: start.light,
    paint(next) {
      wallMat.color.set(next);
    },
  };
}

/** Quiet colours, so that the chosen one stands out. */
const NEIGHBOURS = ['#cdbda9', '#b9b4ab', '#c9b48f', '#a9a49f', '#b8a291'];

/** A neighbour: the same house without what only the chosen one gets. */
export function buildNeighbour(p: PlacedBuilding, kit: Kit): THREE.Group {
  const color = NEIGHBOURS[Math.floor(seeded(`neighbour ${p.building.etak}`)() * NEIGHBOURS.length)] ?? '#cdbda9';
  return buildHouse(p, NO_FACTS, color, kit, false).group;
}
