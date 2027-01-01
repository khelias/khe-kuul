import * as THREE from 'three';
import type { TileBuilding } from '@khelias/geo/state/types';
import { buildBase, buildSill, FLOOR } from './base.ts';
import { buildHouse, buildNeighbour, type House } from './building.ts';
import { USUAL_YARD, type Own, type Yard } from './company.ts';
import { FIGURES } from './figures.ts';
import { buildGlass } from './glass.ts';
import type { Blueprint } from './handmade/blueprint.ts';
import { dress } from './handmade/dress.ts';
import { watchHand } from '@khelias/geo/house/hand';
import { makeKit, type Kit } from './kit.ts';
import type { Kept } from './link.ts';
import type { Keep } from '@khelias/geo/house/parts';
import { picture } from '@khelias/geo/house/picture';
import { lowParts, openBySize, openUp, partAt, type Areas, type LowPart, type Opened } from '@khelias/geo/house/canopy';
import { kept, pinned, toggleOpen } from '@khelias/geo/house/repair';
import { bearingOf, frontOf, sideOfWall, type Side } from '@khelias/geo/house/front';
import { mended } from '@khelias/geo/house/roof';
import { newYear } from './newyear.ts';
import { GROUND, VIEW, clear, doorSpot, freeSpot, outOfTrees, glassRadius, placeBuildings, treesFor, turnOf, usualDoor, type Door, type PlacedBuilding, type Taken, type TreeSpot } from './place.ts';
import type { HouseFacts } from '@khelias/geo/house/register';
import type { Around } from '@khelias/geo/state/around';
import { doorOfHome, frontOfRow, homeAt, roomFor, rowOf } from '@khelias/geo/house/row';
import { wallsOf, type Changes, type OnWall } from '@khelias/geo/house/shape';
import { buildRoom } from './room.ts';
import { watchTurn } from './turning.ts';
import { startSmoke, startSnow } from './snow.ts';
import type { Chosen } from './styles.ts';
import type { Grown } from './trees.ts';
import { placeGlass, writeLetter, type Letter } from './letter.ts';
import { buildFence, buildGround, buildLamp, buildPath, hare, LAMP_HEIGHT, plantTrees, snowman } from './yard.ts';

export interface Shown {
  main: TileBuilding;
  all: readonly TileBuilding[];
  label: string;
  facts: HouseFacts;
  color: string;
  changes: Changes;
  /** what the register says of its size, by which a part of it may be open; not for a house that is known already */
  areas?: Areas | null;
  /** the trees that really stand there; without them it gets invented ones */
  trees?: readonly Grown[] | null;
  yard?: Yard;
  /** the compass bearing of the side in front, for a house whose link knows it */
  front?: number;
  /** how many homes stand side by side in it, and what is lit where not everything is, as its link has them */
  homes?: Kept['homes'];
  rowLeft?: Kept['rowLeft'];
  lit?: Kept['lit'];
  /** what lies round a house chosen here, by which its front door's side is guessed, and its short address */
  guess?: { around: Around; address: string } | null;
  /** it was made by hand: this is drawn in place of what would be worked out from `main` */
  hand?: Blueprint;
  /** it came in a link: at the turn of the year it has fireworks */
  gift: boolean;
}

interface Layer {
  group: THREE.Group;
  trash: { dispose(): void }[];
  keep: Keep;
  kit: Kit;
}

/** A spot on the chosen house, in its own metres: on a wall, or else on a roof, a step or a post. */
export type Touch = OnWall & { wall: boolean };

/** How the house stands, as its link keeps it. */
export interface Standing {
  changes: Changes;
  /** the compass bearing of the side in front, where it is known */
  front: number | undefined;
  /** as many as somebody has said; where a part of it is opened it may have room for fewer, which its row then tells */
  homes: Kept['homes'];
  rowLeft: Kept['rowLeft'];
}

export interface Stage {
  /** Snow so thick that nothing is seen through it, with `label` on the plate. It goes on until `clear`; the globe begins in it. */
  storm(label: string): void;
  /** Lets the snow come down on the house, whose lights come on, or before there is one on a clearing in the wood, with `label` on the plate. */
  clear(label: string): void;
  /** A light in the storm says that the house is there. */
  ready(): void;
  /** Puts another house into the globe once the storm hides it, and tells how it stands there. Nothing changes if `signal` is aborted meanwhile. */
  show(shown: Shown, signal: AbortSignal): Promise<Standing>;
  /** Writes another address on the plate. */
  name(label: string): void;
  /** Whether a pen on the plate says that it can be written on. */
  pen(on: boolean): void;
  /** Whirls the snow. strength 0..1; x and y say which way the hand moved, -1..1 */
  shake(strength: number, x: number, y: number): void;
  /** Lifts the globe, shakes it and sets it down, for who has no phone to shake. */
  swing(): void;
  /** The phone moved: metres a second squared to the right and up on the screen, for `dt` seconds. */
  push(x: number, y: number, dt: number): void;
  /** Brings the house nearer, to put it right. */
  near(on: boolean): void;
  /** The spot on the chosen house at a point of the page. */
  touch(clientX: number, clientY: number): Touch | null;
  /** Whether a point of the page is on the brass plate, or on the globe at all. */
  part(clientX: number, clientY: number): 'plate' | 'globe' | null;
  fittings(): House['fittings'] | null;
  /** The parts of the chosen house that can be opened. */
  low(): readonly LowPart[];
  /** Whether it has a yard that one can stand in. */
  roomy(): boolean;
  /** Puts these into the yard; gives back what there was no room for. */
  yard(yard: Yard): void;
  /** What there was no room for in it. */
  lacking(): readonly (Own | 'men')[];
  /** How many snowmen stand in it. */
  men(): number;
  /** What the chosen house's walls, windows and door are. */
  style(): Chosen | null;
  /** Where the front door was guessed to be, for a house chosen here. */
  guessed(): OnWall | null;
  /** Builds the same house again as it was put right, with this many homes in it: a front door that is only `offered` stays in
   * the middle of its home. One that comes to another side turns that side to the front. */
  change(changes: Changes, homes?: number, offered?: boolean): Standing;
  /** The most homes that fit side by side in it. */
  roomFor(): number;
  /** Lights these windows, or all as they were. */
  light(lit: Kept['lit']): void;
  /** Draws a line round one of its doors, 0 the front door, until told otherwise; never in a picture. */
  mark(what: number | OnWall | null): void;
  paint(color: string): void;
  /** The globe as it stands, for a screen of w by h pixels, on a tall one below the clock, with a sender's words where there are any; null before there is one. */
  picture(w: number, h: number, letter?: Letter | null): Promise<Blob | null>;
}

/** From this strength on a shake puts the lights out. */
const HARD = 0.45;
/** Glass radius in metres up to which the house has a path, a fence and a lamp. */
const YARD = 27;
/** and up to which anybody stands in its yard. */
const ROOMY = 30;
/** Glass radius in metres of the clearing that waits for a house. */
const CLEARING_M = 14;
/** Seconds after the flurry: the windows come on, then the northern lights, and those fade. */
const LIGHTS_S = 2.6;
/** The hand's swing: its length, how often it goes there and back, and how far, in glass radii and radians. */
const SWING = { s: 1.25, times: 3, wide: 0.075, high: 0.1, roll: 0.13 };
const NEAR = 1.65;
/** Seconds from the drift's first crack until the house stands clear. */
const CLEARS_S = 3.4;
const SKY = { from: 2.2, full: 5.2, fade: 18, end: 24 };
/** The second of the fireworks that a picture holds: the shells are open. */
const STILL_S = 219.3;

/** A soft round spot, for the light of windows on the snow and around the panes. */
function spotTexture(): THREE.CanvasTexture {
  return picture(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.42)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  });
}

/** The parts of a house that its changes say are open. */
const openOf = (low: readonly LowPart[], { open }: Changes) => [...new Set((open ?? []).flatMap((o) => partAt(low, o) ?? []))];

function light(scene: THREE.Scene): void {
  // the evening through the window behind, and a warm lamp in the room
  const moon = new THREE.DirectionalLight('#a9c4ff', 2.3);
  moon.position.set(-2.6, 2.7, -1.5);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  Object.assign(moon.shadow.camera, { left: -1.15, right: 1.15, top: 1.15, bottom: -1.15, near: 0.5, far: 7 });
  moon.shadow.bias = -0.0005;
  moon.shadow.normalBias = 0.006;
  moon.shadow.radius = 5;
  const warm = new THREE.DirectionalLight('#ffd2a6', 0.7);
  warm.position.set(2.6, 1.5, 3);
  scene.add(moon, moon.target, warm, new THREE.HemisphereLight('#8fabec', '#5a5268', 0.75));
}

/** The windowsill with the globe on it, for as long as the page is open; null without WebGL. */
export function openStage(host: HTMLElement): Stage | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true });
  } catch {
    return null;
  }
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // nothing in the globe moves by itself: shadows are drawn anew only while all of it turns or leans
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const canvas = renderer.domElement;

  // the stage stays; only a house and its yard are ever thrown away
  const scene = new THREE.Scene();
  const room = buildRoom(scene, renderer, FLOOR);
  light(scene);
  const globe = new THREE.Group();
  globe.rotation.order = 'ZXY';
  scene.add(globe);
  const spot = spotTexture();
  const kit = makeKit(spot);
  const { body, plate, write } = buildBase(globe, room.grain, () => { wake(); });
  const sill = new THREE.Group();
  scene.add(sill);
  buildSill(sill, room.grain, spot);
  const glass = buildGlass(scene, room.cube, reduced);
  const snow = startSnow(globe, spot, reduced);
  // always there, so that the shaders stay the same: the lamp by the path and the one over the door
  const lampLight = new THREE.PointLight('#ffab55', 0, 0, 2);
  const doorLight = new THREE.PointLight('#ffa04a', 0, 0, 2);
  // the ground with all that stands on it: it turns on the base when another side comes to the front
  const table = new THREE.Group();
  globe.add(table);
  table.add(lampLight, doorLight);

  /** the parts that were taken out, kept until the next frame is drawn, so that the shaders they share live on */
  let old: { dispose(): void }[] = [];
  /** A part of the globe that is built anew by itself, in the place of `was`. */
  const layer = (within: THREE.Object3D, was: Layer | null): Layer => {
    if (was) {
      was.group.removeFromParent();
      old.push(...was.trash);
    }
    const group = new THREE.Group();
    within.add(group);
    const trash: Layer['trash'] = [];
    const keep: Keep = (t) => {
      trash.push(t);
      return t;
    };
    return { group, trash, keep, kit: { ...kit, keep } };
  };
  /** the real place in metres with the neighbours and the smoke; in it the chosen house, and what grows and stands around */
  let land: Layer | null = null;
  let home: Layer | null = null;
  let yard: Layer | null = null;
  let house: House | null = null;
  let marked: number | OnWall | null = null;
  let drift: ((dt: number) => void) | null = null;
  /** what there was no room for in the yard */
  let unseen: (Own | 'men')[] = [];
  let standing = 0;
  let now: (Shown & { radius: number; placed: PlacedBuilding[]; low: LowPart[]; opened: Opened; turn: number; guessed: OnWall | null }) | null = null;

  const layLand = (radius: number): Layer => {
    land = layer(table, land);
    land.group.scale.setScalar(1 / radius);
    // its ground a little under the glass's middle
    land.group.position.y = -GROUND;
    return land;
  };
  /** Ground and trees, the same every time for `name`. */
  const grow = (placed: readonly PlacedBuilding[], radius: number, name: string, door: Door | null, grown: readonly Grown[] | null = null): { yard: Layer; trees: readonly TreeSpot[] } => {
    yard = layer(land?.group ?? table, yard);
    const trees = treesFor(placed, radius, door, grown);
    yard.group.add(buildGround(placed, trees, radius, name, radius < YARD ? door : null, yard.keep));
    plantTrees(yard.group, trees, yard.keep);
    return { yard, trees };
  };
  const stand = (in_: Layer, what: THREE.Object3D, x: number, z: number, turn: number) => {
    what.position.set(x, 0, z);
    what.rotation.y = turn;
    in_.group.add(what);
  };

  const buildHome = () => {
    const [first] = now?.placed ?? [];
    if (!land || !now || !first) return;
    home = layer(land.group, home);
    house = now.hand ? dress(first, now.hand, home.kit) : buildHouse(first, now.facts, now.color, home.kit, true, now.changes, now.opened, now);
    home.group.add(house.group);
    house.mark(marked);
  };

  const buildYard = () => {
    if (!now) return;
    const { placed, radius, main } = now;
    const door = house?.door ?? null;
    const { yard: around, trees } = grow(placed, radius, main.etak, door, now.trees);
    const lit = (lamp: THREE.PointLight, power: number, x = 0, y = 0, z = 0) => {
      lamp.intensity = power;
      lamp.position.set(x / radius, y / radius - GROUND, z / radius);
    };
    lit(lampLight, 0);
    lit(doorLight, 0);
    const taken: Taken[] = [];
    // a yard is for a house; a block of flats has the street
    if (door && radius < YARD) {
      const reach = buildPath(around.group, placed, door, radius, around.kit);
      const out = Math.max(2.4, reach * 0.62);
      for (const aside of [-2.3, 2.3]) {
        const [x, z] = [door.x + door.nx * out + door.nz * aside, door.z + door.nz * out - door.nx * aside];
        if (Math.hypot(x, z) > radius * 0.8 || !clear(placed, door, x, z, 0.6)) continue;
        around.group.add(buildLamp(x, z, around.kit));
        lit(lampLight, 0.1, x, LAMP_HEIGHT, z);
        taken.push({ x, z });
        break;
      }
      lit(doorLight, 0.07, door.x + door.nx * 1.4, 2, door.z + door.nz * 1.4);
    }
    unseen = [];
    standing = 0;
    const parked = radius < ROOMY ? furnish(around, now, door, taken, trees) : null;
    if (door && radius < YARD) buildFence(around.group, placed, radius, door, around.kit, parked);
  };
  /** Puts into the yard who and what the house has there, beside what is `taken` already; gives back where the car is. */
  const furnish = (around: Layer, { placed, radius, yard: wished = USUAL_YARD }: NonNullable<typeof now>, door: Door | null, taken: Taken[], grown: readonly TreeSpot[]): Taken | null => {
    let parked: Taken | null = null;
    const { men, ...own } = wished;
    const spare = freeSpot(placed, radius, door, taken, 1, grown);
    // side by side as the viewer sees them, the next ones a little smaller and behind, or where else there is room for them
    const row: { x: number; z: number }[] = [];
    for (const [aside, back] of [[0, 0], [1.35, -0.5], [-1.35, -0.5], [2.7, -0.5], [-2.7, -0.5], [0.7, -1.9], [-0.7, -1.9], [2.05, -1.9], [-2.05, -1.9]] as const) {
      if (!spare || row.length === men) break;
      const [x, z] = [spare.x + aside * Math.cos(VIEW) + back * Math.sin(VIEW), spare.z - aside * Math.sin(VIEW) + back * Math.cos(VIEW)];
      const free = Math.hypot(x, z) < radius * 0.84 - 0.7 && clear(placed, door, x, z, 0.65) && outOfTrees(grown, x, z, 0.65) && taken.every((t) => Math.hypot(t.x - x, t.z - z) > 1);
      if (row.length > 0 && !free) continue;
      const man = snowman(around.kit, row.length);
      man.scale.setScalar(1 - 0.09 * row.length);
      stand(around, man, x, z, VIEW);
      row.push({ x, z });
    }
    standing = row.length;
    if (standing < men) unseen.push('men');
    if (spare && men > 0) taken.push({ ...spare, gap: 0.4 + 0.6 * men });
    // the largest first, while there is room
    for (const what of ['car', 'dog', 'cat', 'sledge'] as const) {
      if (!own[what]) continue;
      const { make, scale, gap, turn } = FIGURES[what];
      const spot = (what === 'car' ? null : doorSpot(placed, radius, door, taken, gap, grown)) ?? freeSpot(placed, radius, door, taken, gap, grown);
      if (!spot) {
        unseen.push(what);
        continue;
      }
      const it = make(around.kit);
      it.scale.setScalar(scale);
      stand(around, it, spot.x, spot.z, VIEW + turn);
      taken.push({ ...spot, gap });
      if (what === 'car') parked = spot;
    }
    const other = freeSpot(placed, radius, door, taken, 1, grown);
    if (other && spare) stand(around, hare(around.kit), other.x, other.z, Math.atan2(spare.x - other.x, spare.z - other.z) * 0.6 + VIEW * 0.4);
    return parked;
  };

  /** The land with the neighbours, the house and its yard, the side of `now.turn` in front. */
  const buildAll = () => {
    if (!now) return;
    now.placed = placeBuildings(now.main, now.all, now.radius, now.turn);
    const ground = layLand(now.radius);
    for (const p of now.placed.slice(1)) ground.group.add(buildNeighbour(p, ground.kit));
    buildHome();
    buildYard();
    drift = house?.smoke ? startSmoke(ground.group, spot, house.smoke, ground.keep) : null;
  };
  const doorSide = (): Side | null => {
    const door = house?.fittings.doors[0];
    return door ? sideOfWall(door) : null;
  };
  /** The side with the front door becomes the known front, and is turned there; false when it is there already. */
  const bringFront = (side: Side): boolean => {
    if (!now || !house) return false;
    now.front = Math.round(bearingOf(now.main, side)) % 360;
    // from another side the house would look for its place anew
    now.changes = pinned(house.fittings, now.changes, now.front);
    if (now.turn === side * 90) return false;
    now.turn = side * 90;
    buildAll();
    return true;
  };

  const build = ({ areas = null, ...shown }: Shown): Standing => {
    marked = null;
    if (shown.hand) {
      const { main, changes, front, homes, rowLeft, hand: { radius, turn } } = shown;
      now = { ...shown, radius, low: [], opened: { building: main, posts: [], beams: [] }, placed: [], turn, guessed: null };
      buildAll();
      return { changes, front, homes, rowLeft };
    }
    const main = mended(shown.main);
    const radius = glassRadius(main);
    const low = lowParts(main);
    const lies = shown.guess;
    const row = lies && shown.homes ? frontOfRow(main, lies.around, lies.address, shown.homes) : null;
    const guess = row ?? (lies ? frontOf(main, lies.around, lies.address) : null);
    const homes = lies && !row ? undefined : shown.homes;
    const guessed = guess && kept(guess.door);
    const asked = guessed ? { ...shown.changes, door: guessed } : shown.changes;
    const part = areas && !asked.open ? openBySize(low, areas) : null;
    const changes = (part && toggleOpen({ low, doors: [guess?.door ?? usualDoor(main)] }, asked, part, guessed)) ?? asked;
    const opened = openUp(main, openOf(low, changes), low);
    const front = guess?.bearing ?? shown.front;
    now = { ...shown, homes, changes, main, radius, low, opened, placed: [], turn: turnOf(opened.building, changes.door, front), guessed, ...(front !== undefined && { front }) };
    buildAll();
    const side = guess || (homes && front === undefined) ? doorSide() : null;
    if (side !== null) bringFront(side);
    // what was not chosen is told too: a link that says nothing of the frames is one from before they had a colour
    return { changes: { ...now.changes, style: { ...now.changes.style, frame: house?.style.frame ?? null } }, front: now.front, homes, rowLeft: homes && now.rowLeft ? true : undefined };
  };

  const clearing = (label: string) => {
    layLand(CLEARING_M);
    const { yard: around } = grow([], CLEARING_M, 'clearing', null);
    stand(around, snowman(around.kit), 2.2, 4.6, VIEW);
    stand(around, hare(around.kit), -1.6, 6.2, VIEW + 0.7);
    named = label;
  };

  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 30);
  let far = 5;
  const finger = new THREE.Raycaster();
  const size = { w: 0, h: 0 };
  const wake = () => {
    if (raf === 0) raf = requestAnimationFrame(frame);
  };
  // the globe is turned, not the viewer, so the light plays over the house
  const hand = watchHand(canvas, -VIEW, !reduced, wake);
  const turn = watchTurn(-VIEW, reduced);
  const yaw = () => hand.yaw + turn.globe();
  /** The room fills the page, the globe the part of it that the words leave free: its middle and its smaller side. */
  const free = { x: 0, y: 0, side: 390 };
  const seen = { ...free };
  const look = () => {
    const half = Math.tan((camera.fov * Math.PI) / 360);
    far = 1 / (half * seen.side / size.h) + 0.35;
    camera.setViewOffset(size.w, size.h, size.w / 2 - seen.x, size.h / 2 - seen.y, size.w, size.h);
    camera.updateProjectionMatrix();
  };
  const fit = () => {
    const [w, h] = [canvas.clientWidth || 390, canvas.clientHeight || 844];
    const box = host.getBoundingClientRect();
    Object.assign(free, { x: box.left + box.width / 2, y: box.top + box.height / 2, // not so small that the room would end above it
      side: Math.max(h * 0.3, Math.min(box.width, box.height)) });
    if (w === size.w && h === size.h) return;
    renderer.setSize(w, h, false);
    Object.assign(size, { w, h });
    camera.aspect = w / h;
    Object.assign(seen, free);
    look();
    // at once: a canvas whose size changed is empty until it is drawn
    if (canvas.classList.contains('drawn')) renderer.render(scene, camera);
  };

  /** where the phone's own movement has pushed the globe: it hangs back, then comes after */
  const pushed = { x: 0, y: 0, vx: 0, vy: 0 };
  /** seconds into the swing, and the swings that have stirred the snow already */
  let swinging = SWING.s;
  let stirred = 0;
  const zoom = { at: 1, to: 1 };
  /** how brightly the windows shine */
  let glow = 0;
  /** the flurry: how thick it is and where it is going */
  const cloud = { thick: 1, wanted: 1 };
  /** what the plate says once the snow is down */
  let named = '';
  let penned = true;
  /** seconds since the flurry thinned */
  let evening = 0;
  /** fireworks over the house in place of the northern lights */
  let festive = false;
  /** the light in the storm, and where it is going */
  const warm = { level: 0, wanted: 0 };
  /** who waits for the night to be full, to change the house under it */
  let waiting: (() => void)[] = [];
  /** how the globe stood when its shadows were last drawn */
  const cast = { yaw: NaN, roll: 0 };
  let time = 0;
  let raf = 0;
  let last = 0;

  /** the picture's sharpness, and the milliseconds that its last frames took one after another */
  let ratio = Math.min(window.devicePixelRatio || 1, 2);
  let slow: number[] = [];
  /** how sharp it was before the snow went up, which is heavier to draw than all that comes after it */
  let sharp = 0;
  /** A phone that cannot keep up gets a coarser picture, once and for all, rather than a jerky one. */
  const pace = (ms: number) => {
    slow.push(ms);
    if (slow.length < 10) return;
    const usual = slow.sort((a, b) => a - b)[5] ?? 0;
    slow = [];
    if (usual < 45 || ratio <= 0.5) return;
    ratio = Math.max(0.5, ratio * 0.65);
    renderer.setPixelRatio(ratio);
  };

  const frame = (now: number) => {
    raf = 0;
    if (document.hidden) return;
    if (last !== 0) pace(now - last);
    const dt = Math.min(0.04, last === 0 ? 0.016 : (now - last) / 1000);
    last = now;
    time += dt;
    for (const [p, v] of [['x', 'vx'], ['y', 'vy']] as const) {
      pushed[v] += (-210 * pushed[p] - 15 * pushed[v]) * dt;
      pushed[p] = Math.min(0.16, Math.max(-0.16, pushed[p] + pushed[v] * dt));
    }
    const drifting = Math.abs(pushed.x) + Math.abs(pushed.y) + Math.abs(pushed.vx) + Math.abs(pushed.vy) > 0.002;
    swinging = Math.min(SWING.s, swinging + dt);
    const held = Math.sin((Math.PI * swinging) / SWING.s) ** 0.8;
    const beat = Math.PI * 2 * SWING.times * (swinging / SWING.s);
    if (swinging < SWING.s * 0.8 && beat > (stirred + 0.5) * Math.PI) {
      snow.shake(0.5, stirred % 2 === 0 ? 1 : -1, 1, yaw());
      stirred++;
    }
    const moved = drifting || swinging < SWING.s;
    const aside = moved ? pushed.x + held * SWING.wide * Math.sin(beat) : 0;
    const roll = moved ? -pushed.x * 1.1 - held * SWING.roll * Math.sin(beat - 0.5) : 0;
    const spun = turn.step(dt);
    table.rotation.y = turn.ground();
    const turning = hand.step(dt) || spun;
    if (!(Math.abs(yaw() + turn.ground() - cast.yaw) + Math.abs(roll - cast.roll) < 0.003)) {
      renderer.shadowMap.needsUpdate = true;
      Object.assign(cast, { yaw: yaw() + turn.ground(), roll });
    }
    globe.rotation.set(0, yaw(), roll);
    // leaning it stands on its base's edge. The glass has to stay at the middle, so the sill and the eye move instead
    const tilt = Math.abs(roll);
    const lift = -FLOOR * (Math.cos(tilt) - 1) + 1.02 * Math.sin(tilt) + (moved ? Math.max(0, pushed.y) + held * SWING.high : 0);
    sill.position.set(-aside, -lift, 0);
    // nearer, and to where the words now leave room
    const [closer, shift] = [zoom.to - zoom.at, Math.hypot(free.x - seen.x, free.y - seen.y, free.side - seen.side)];
    const settling = closer !== 0 || shift > 0;
    if (settling) {
      const step = reduced || (Math.abs(closer) < 0.002 && shift < 0.3) ? 1 : 1 - Math.exp(-dt * 7);
      zoom.at += closer * step;
      for (const k of ['x', 'y', 'side'] as const) seen[k] += (free[k] - seen[k]) * step;
      camera.zoom = zoom.at;
      look();
    }
    camera.position.set(-aside, -0.08 - lift + far * Math.sin(hand.tip), far * Math.cos(hand.tip));
    camera.lookAt(-aside, -0.08 - lift, 0);

    const change = cloud.wanted - cloud.thick;
    cloud.thick += Math.sign(change) * Math.min(Math.abs(change), dt * (change > 0 ? 2.2 : 1 / CLEARS_S));
    if (cloud.wanted === 1) snow.storm();
    if (change < 0 && sharp === 0) sharp = ratio;
    else if (change === 0 && cloud.thick === 0 && sharp > 0) {
      if (ratio < sharp) renderer.setPixelRatio(ratio = sharp);
      [slow, sharp] = [[], 0];
    }
    warm.level += (warm.wanted - warm.level) * (1 - Math.exp(-dt * 2.4));
    glass.flurry(cloud.thick, warm.level * (reduced ? 1 : 0.86 + 0.14 * Math.sin(time * 2.1)), time, roll);
    if (cloud.thick === 1) {
      waiting.forEach((go) => { go(); });
      waiting = [];
    }
    // first its windows through the snow, then the house, then who it is
    if (cloud.wanted === 0 && cloud.thick < 0.62) evening += dt;
    if (cloud.wanted === 0 && cloud.thick < 0.42) warm.wanted = 0;
    if (cloud.wanted === 0 && cloud.thick < 0.35) write(named, penned);
    const shine = Math.min(1, evening / LIGHTS_S);
    // out in a moment, not at a stroke
    glow = Math.max(shine, glow - dt * 3.5);
    house?.light(glow);
    const [rise, fall] = [(evening - SKY.from) / (SKY.full - SKY.from), (SKY.end - evening) / (SKY.end - SKY.fade)];
    glass.sky(Math.min(1, Math.max(0, Math.min(rise, fall))), !reduced ? time : festive ? STILL_S : 0, festive);
    const falling = snow.step(dt);
    drift?.(dt);
    // under the full snow it is drawn only with its shadows, which also makes it ready
    if (land) land.group.visible = cloud.thick < 1 || renderer.shadowMap.needsUpdate;
    renderer.render(scene, camera);
    for (const t of old) t.dispose();
    old = [];
    if (!canvas.classList.contains('drawn')) canvas.classList.add('drawn');
    if (falling || turning || moved || settling || cloud.wanted === 1 || change !== 0 || glow > shine || evening < SKY.end) wake();
    else last = 0;
  };

  document.addEventListener('visibilitychange', () => {
    last = 0;
    wake();
  });
  // a phone may take the drawing context away and give it back empty
  canvas.addEventListener('webglcontextrestored', () => {
    room.reflect();
    renderer.shadowMap.needsUpdate = true;
    wake();
  });
  renderer.setPixelRatio(ratio);
  // the picture that waited stays under it until the globe is whole
  const waited = host.firstElementChild;
  if (reduced) waited?.remove();
  else canvas.addEventListener('animationend', () => { waited?.remove(); }, { once: true });
  host.append(canvas);
  fit();
  const watch = new ResizeObserver(() => {
    fit();
    wake();
  });
  watch.observe(host);
  watch.observe(canvas);
  // a page too small for all of it scrolls, and the globe with it
  window.addEventListener('scroll', () => {
    fit();
    Object.assign(seen, free);
    look();
    wake();
  }, { passive: true });

  const aim = (clientX: number, clientY: number) => {
    const box = canvas.getBoundingClientRect();
    finger.setFromCamera(new THREE.Vector2(((clientX - box.left) / box.width) * 2 - 1, 1 - ((clientY - box.top) / box.height) * 2), camera);
  };

  return {
    storm(label) {
      write(label, false);
      cloud.wanted = 1;
      warm.wanted = 0;
      snow.shake(0.8, -0.4, 1, yaw());
      wake();
    },
    clear(label) {
      if (!land) {
        clearing(label);
        renderer.shadowMap.needsUpdate = true;
      }
      if (cloud.thick > 0.9) snow.burst();
      else snow.shake(0.5, 0.4, 1, yaw());
      cloud.wanted = 0;
      // without the burst its chimney would be seen to climb out of the drift
      warm.wanted = house && !reduced ? 1 : 0;
      evening = 0;
      wake();
    },
    ready() {
      warm.wanted = 1;
      wake();
    },
    async show(shown, signal) {
      if (cloud.thick < 1) await new Promise<void>((done) => { waiting.push(done); });
      if (signal.aborted) return { changes: shown.changes, front: shown.front, homes: shown.homes, rowLeft: shown.rowLeft };
      const stands = build(shown);
      named = shown.label;
      festive = shown.gift && newYear(new Date()) !== null;
      evening = glow = 0;
      renderer.shadowMap.needsUpdate = true;
      wake();
      return stands;
    },
    pen(on) {
      penned = on;
      wake();
    },
    name(label) {
      named = label;
      wake();
    },
    shake(strength, x, y) {
      const s = Math.min(1, Math.max(0, strength));
      snow.shake(s, x, y, yaw());
      if (!reduced && s > HARD) evening = 0;
      wake();
    },
    swing() {
      if (reduced) snow.shake(1, 0, 1, yaw());
      else {
        swinging = stirred = 0;
        evening = 0;
      }
      wake();
    },
    push(x, y, dt) {
      if (reduced) return;
      pushed.vx -= x * dt * 1.5;
      pushed.vy -= y * dt * 1.5;
      wake();
    },
    near(on) {
      zoom.to = on ? NEAR : 1;
      wake();
    },
    part(clientX, clientY) {
      aim(clientX, clientY);
      if (finger.intersectObject(plate).length > 0) return 'plate';
      return glass.hit(finger) || finger.intersectObject(body).length > 0 ? 'globe' : null;
    },
    touch(clientX, clientY) {
      if (!house?.shell || !land) return null;
      aim(clientX, clientY);
      // roofs, trees and the neighbours stand before a wall as they do for the eye
      const [hit] = finger.intersectObject(land.group).filter(({ object }) => object === house?.shell || object.castShadow);
      if (!hit?.face || !house.group.children.includes(hit.object)) return null;
      const { x, y, z } = house.group.worldToLocal(hit.point);
      const { x: nx, z: nz } = hit.face.normal;
      const len = Math.hypot(nx, nz) || 1;
      return { x, y, z, nx: nx / len, nz: nz / len, wall: hit.object === house.shell };
    },
    fittings: () => house?.fittings ?? null,
    low: () => now?.low ?? [],
    roomy: () => !!now && now.radius < ROOMY,
    yard(yard) {
      if (!now) return;
      now.yard = yard;
      buildYard();
      renderer.shadowMap.needsUpdate = true;
      wake();
    },
    lacking: () => unseen,
    men: () => standing,
    style: () => house?.style ?? null,
    guessed: () => now?.guessed ?? null,
    change(changes, homes = now?.homes, offered = false) {
      if (!now) return { changes, front: undefined, homes: undefined, rowLeft: undefined };
      const [side, stood] = [doorSide(), now.turn];
      const before = house?.fittings.row ?? null;
      // a door that was only offered goes to the middle of its home as the homes grow wider
      if (offered && homes && homes !== now.homes && changes.door && side !== null && house) {
        const walls = wallsOf(now.opened.building);
        const row = rowOf(now.main, walls, side, homes, now.rowLeft);
        const others = house.fittings.doors.slice(1, 1 + changes.doors.length).filter((d) => d !== null);
        // one in the gable stays there
        const door = row?.side === side ? doorOfHome(walls, row, homeAt(row, changes.door), others) : null;
        if (door) changes = { ...changes, door: kept(door) };
        if (now.guessed) now.guessed = changes.door;
      }
      const doors = () => [house?.door, ...(house?.door?.others ?? [])].map((d) => d && [d.x, d.z, d.nx, d.nz].map((v) => v.toFixed(2)).join(' ')).join();
      const was = doors();
      if (changes.open !== now.changes.open) now.opened = openUp(now.main, openOf(now.low, changes), now.low);
      now.changes = changes;
      now.homes = homes;
      buildHome();
      const to = doorSide();
      // with the door in a gable the other homes' stay on the side where they were
      if (before && to !== null) now.rowLeft = before.side === (to + 3) % 4 || undefined;
      // also where the door that a link knew has no room any more, and the house has found it another side
      if (to !== null && (to !== side || ((now.front !== undefined || homes) && to * 90 !== now.turn)) && bringFront(to)) {
        turn.from(hand.yaw, ((now.turn - stood) * Math.PI) / 180);
        // the trees find new places under it
        if (!reduced) snow.shake(0.5, Math.sign(turn.ground()), 0.6, yaw());
      }
      // the path leads to the front door, and nothing stands before the others, wherever the change has put them
      else if (doors() !== was) buildYard();
      // the homes stand along a side, which the link has to know
      if (to !== null && homes && now.front === undefined) bringFront(to);
      renderer.shadowMap.needsUpdate = true;
      wake();
      return { changes: pinned(house?.fittings ?? { doors: [] }, now.changes, now.front), front: now.front, homes: now.homes || undefined, rowLeft: now.homes ? now.rowLeft : undefined };
    },
    roomFor: () => (now ? roomFor(now.main, wallsOf(now.opened.building), ((now.turn / 90) % 4) as Side, now.rowLeft) : 0),
    light(lit) {
      if (!now) return;
      now.lit = lit;
      buildHome();
      renderer.shadowMap.needsUpdate = true;
      wake();
    },
    mark(what) {
      if (what === marked) return;
      marked = what;
      house?.mark(what);
      wake();
    },
    paint(color) {
      if (now) now.color = color;
      house?.paint(color);
      wake();
    },
    picture(w, h, letter = null) {
      const lost = () => canvas.getContext('webgl2')?.isContextLost() ?? true;
      if (!now || lost()) return Promise.resolve(null);
      const was = { size: { ...size }, seen: { ...seen } };
      // the evening at its best: snow in the air, the lights on, nothing to press on the plate
      snow.shake(0.8, 0.4, 1, yaw());
      for (let i = 0; i < 55; i++) snow.step(0.04);
      house?.light(1);
      house?.mark(null);
      glass.flurry(0, 0, 0, 0);
      glass.sky(1, festive ? STILL_S : time, festive);
      write(named, false);
      // as it will stand, also while it is still coming round
      globe.rotation.set(0, hand.yaw + turn.rest(), 0);
      table.rotation.y = 0;
      sill.position.set(0, 0, 0);
      renderer.shadowMap.needsUpdate = true;
      const draw = (to: typeof size, place: typeof seen, zoomed: number, sharp: number) => {
        renderer.setPixelRatio(sharp);
        renderer.setSize(to.w, to.h, false);
        Object.assign(size, to);
        Object.assign(seen, place);
        Object.assign(camera, { aspect: to.w / to.h, zoom: zoomed });
        look();
        camera.position.set(0, -0.08 + far * Math.sin(hand.tip), far * Math.cos(hand.tip));
        camera.lookAt(0, -0.08, 0);
        renderer.render(scene, camera);
      };
      const place = placeGlass(w, h, letter);
      draw({ w, h }, place, 1, 1);
      // what is on the canvas is copied before this returns, so the page may be drawn again at once
      const sheet = letter ? document.createElement('canvas') : canvas;
      const ctx = letter && Object.assign(sheet, { width: w, height: h }).getContext('2d');
      if (ctx) {
        ctx.drawImage(canvas, 0, 0);
        writeLetter(ctx, w, h, place, letter);
      }
      const made = new Promise<Blob | null>((done) => { sheet.toBlob(done, 'image/jpeg', 0.93); });
      const black = lost() || (letter && !ctx);
      write(named, penned);
      house?.mark(marked);
      draw(was.size, was.seen, zoom.at, ratio);
      wake();
      return black ? Promise.resolve(null) : made;
    },
  };
}
