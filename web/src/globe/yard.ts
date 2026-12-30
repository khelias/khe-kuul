// The invented ground around the houses: the snow with its shade and light, spruces, a fence, a lamp.
import * as THREE from 'three';
import type { Kit } from './kit.ts';
import { many, type Keep, type Part, type Triple } from '@khelias/geo/house/parts';
import { picture } from '@khelias/geo/house/picture';
import { before } from '@khelias/geo/house/shape';
import { GROUND_R, STEP_OUT, clear, type Door, type PlacedBuilding, type Taken, type TreeSpot } from './place.ts';
import { seeded } from '@khelias/geo/house/random';

/** The snow seen from above: blue shade gathered by the walls and under the trees, lamplight on top. */
function shade(placed: readonly PlacedBuilding[], trees: readonly TreeSpot[], radius: number): THREE.CanvasTexture {
  const SIZE = 512;
  return picture(SIZE, SIZE, (ctx) => {
  const k = SIZE / 2 / (radius * GROUND_R);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, SIZE, SIZE);
  // only the shadow of each shape is seen: the shape itself is drawn far outside
  const AWAY = 4000;
  ctx.shadowOffsetX = AWAY;
  for (const [reach, alpha] of [[3.2, 0.5], [0.9, 0.75]] as const) {
    ctx.shadowColor = `rgba(38,56,104,${String(alpha)})`;
    ctx.shadowBlur = reach * k;
    for (const p of placed) {
      const [w, , d] = p.building.size;
      ctx.save();
      ctx.translate(SIZE / 2 + p.x * k - AWAY, SIZE / 2 + p.z * k);
      ctx.rotate(-p.turn);
      ctx.fillRect((-w / 2) * k, (-d / 2) * k, w * k, d * k);
      ctx.restore();
    }
  }
  ctx.shadowColor = 'rgba(38,56,104,0.6)';
  for (const t of trees) {
    ctx.shadowBlur = t.height * 0.16 * k;
    ctx.beginPath();
    ctx.arc(SIZE / 2 + t.x * k - AWAY, SIZE / 2 + t.z * k, t.height * 0.15 * k, 0, Math.PI * 2);
    ctx.fill();
  }
  });
}

/** Fine grain, so that light breaks on the snow. */
function grain(): THREE.Texture {
  const random = seeded('grain');
  const t = picture(256, 256, (ctx) => {
  const image = ctx.createImageData(256, 256);
  for (let i = 0; i < image.data.length; i += 4) {
    const v = 110 + random() * 145;
    image.data[i] = image.data[i + 1] = image.data[i + 2] = v;
    image.data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  });
  // heights, not colours
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(9, 9);
  return t;
}

/** The same in every yard, so made once: the snow's grain and three kinds of spruce. */
let made: { grain: THREE.Texture; spruces: THREE.BufferGeometry[]; needles: THREE.Material; bark: THREE.Material; trunk: THREE.BufferGeometry } | null = null;
const same = () =>
  (made ??= {
    grain: grain(),
    spruces: [0, 1, 2].map(spruce),
    needles: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide, envMapIntensity: 0.5 }),
    bark: new THREE.MeshStandardMaterial({ color: '#3a2a22', roughness: 1 }),
    trunk: new THREE.CylinderGeometry(0.5, 0.7, 1, 7),
  });

export function buildGround(placed: readonly PlacedBuilding[], trees: readonly TreeSpot[], radius: number, seed: string, door: Door | null, keep: Keep): THREE.Mesh {
  const g = keep(new THREE.RingGeometry(0, GROUND_R * 1.01, 128, 72));
  const random = seeded(`snow ${seed}`);
  const [pa, pb, pc] = [random() * 6, random() * 6, random() * 6];
  const pos = g.attributes.position;
  if (pos) {
    for (let i = 0; i < pos.count; i++) {
      const [x, z] = [pos.getX(i), -pos.getY(i)];
      const r = Math.hypot(x, z) / GROUND_R;
      const roll = Math.sin(x * 5 + pa) * Math.sin(z * 4.2 + pb) + 0.5 * Math.sin((x - z) * 8 + pc);
      // drifts against the walls, a bank along the glass
      let drift = 0;
      for (const p of placed) {
        const [dx, dz] = [x * radius - p.x, z * radius - p.z];
        const [c, s] = [Math.cos(p.turn), Math.sin(p.turn)];
        const [w, , d] = p.building.size;
        const off = Math.hypot(Math.max(0, Math.abs(dx * c - dz * s) - w / 2), Math.max(0, Math.abs(dx * s + dz * c) - d / 2));
        drift = Math.max(drift, 0.28 * Math.exp(-off / 0.7));
      }
      let high = roll * 0.02 * Math.max(0, r - 0.4) + drift / radius + 0.05 * Math.max(0, r - 0.86) + 0.0015;
      if (door) {
        // low where the path is swept, on both sides of it a gentle slope
        const sweep = (d: Door, far: number) => {
          const { out, aside } = before(d, x * radius, z * radius);
          if (out > 0) high = Math.min(high, (0.1 + (Math.max(0, aside - 1.1) + Math.max(0, out - far)) * 0.4) / radius);
        };
        sweep(door, Infinity);
        door.others?.forEach((o) => { sweep(o, STEP_OUT - 1); });
      }
      pos.setZ(i, high);
      // down behind the brass, so that no gap shows
      if (r > 0.995) pos.setZ(i, -0.04);
    }
    g.computeVertexNormals();
  }
  const map = keep(shade(placed, trees, radius));
  const mesh = new THREE.Mesh(g, keep(new THREE.MeshStandardMaterial({ color: '#f1f5ff', map, bumpMap: same().grain, bumpScale: 0.6, roughness: 0.72, envMapIntensity: 0.55 })));
  mesh.scale.setScalar(radius);
  mesh.rotation.x = -Math.PI / 2;
  mesh.receiveShadow = true;
  return mesh;
}

/** A spruce one unit high: drooping tiers with ragged rims, snow lying on them. */
function spruce(seed: number): THREE.BufferGeometry {
  const random = seeded(`spruce ${String(seed)}`);
  const TIERS = 9;
  const ROUND = 15;
  const position: number[] = [];
  const color: number[] = [];
  const green = [0.035, 0.15, 0.1] as const;
  const white = [0.86, 0.91, 1] as const;
  const put = (x: number, y: number, z: number, snow: number) => {
    position.push(x, y, z);
    color.push(...green.map((g, i) => g + ((white[i] ?? 1) - g) * snow));
  };
  for (let t = 0; t < TIERS; t++) {
    const k = t / TIERS;
    const top = 0.2 + 0.8 * ((t + 1) / TIERS);
    const low = top - 0.21 * (1 - k * 0.35);
    const reach = 0.235 * (1 - k) ** 0.85 + 0.03;
    const turn = random() * 6;
    const rim = Array.from({ length: ROUND * 2 }, (_, i) => {
      const a = turn + (i / (ROUND * 2)) * Math.PI * 2;
      const out = reach * (i % 2 === 0 ? 0.92 + random() * 0.2 : 0.6 + random() * 0.12);
      return { x: Math.cos(a) * out, z: Math.sin(a) * out, y: low + (i % 2 === 0 ? -0.012 : 0.022) + random() * 0.012 };
    });
    const mid = rim.map((p) => ({ x: p.x * 0.55, z: p.z * 0.55, y: top - (top - p.y) * 0.62, snow: random() < 0.66 ? random() * 0.22 : 0.7 + random() * 0.25 }));
    rim.forEach((p, i) => {
      const j = (i + 1) % rim.length;
      const [q, m, n] = [rim[j], mid[i], mid[j]];
      if (!q || !m || !n) return;
      const tip = i % 2 === 0;
      put(0, top, 0, 0.25); put(n.x, n.y, n.z, n.snow); put(m.x, m.y, m.z, m.snow);
      put(m.x, m.y, m.z, m.snow); put(n.x, n.y, n.z, n.snow); put(p.x, p.y, p.z, tip ? 0.6 : 0);
      put(n.x, n.y, n.z, n.snow); put(q.x, q.y, q.z, tip ? 0 : 0.6); put(p.x, p.y, p.z, tip ? 0.6 : 0);
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.computeVertexNormals();
  return g;
}

export function plantTrees(parent: THREE.Object3D, trees: readonly TreeSpot[], keep: Keep): void {
  const { spruces, needles, bark, trunk } = same();
  spruces.forEach((shape, kind) => {
    const mine = trees.filter((_, i) => i % spruces.length === kind);
    many(parent, keep, shape, needles, mine.map((t, i) => {
      const wide = t.height * (0.92 + ((i * 7) % 5) * 0.05);
      return { at: [t.x, 0, t.z], size: [wide, t.height, wide], turn: i * 2.4 + kind };
    }), true);
  });
  many(parent, keep, trunk, bark, trees.map((t) => ({ at: [t.x, t.height * 0.08, t.z], size: [t.height * 0.035, t.height * 0.2, t.height * 0.035] })));
}

/** A path swept from the door to the glass, or to the neighbour in its way; gives back how long it is. */
export function buildPath(parent: THREE.Object3D, placed: readonly PlacedBuilding[], door: Door, radius: number, kit: Kit): number {
  const along = -(door.x * door.nx + door.z * door.nz);
  const glass = along + Math.sqrt(Math.max(0, along ** 2 + (radius * 0.9) ** 2 - door.x ** 2 - door.z ** 2));
  let reach = 1.5;
  while (reach < glass && clear(placed.slice(1), null, door.x + door.nx * (reach + 0.5), door.z + door.nz * (reach + 0.5), 0.7)) reach += 0.5;
  reach = Math.min(reach, glass);
  const path = new THREE.Mesh(kit.box, kit.path);
  path.scale.set(1.3, 0.16, Math.max(0.5, reach - 1));
  path.position.set(door.x + (door.nx * (reach + 1)) / 2, 0.1, door.z + (door.nz * (reach + 1)) / 2);
  path.rotation.y = Math.atan2(door.nx, door.nz);
  path.receiveShadow = true;
  parent.add(path);
  return reach;
}

/** A picket fence along the front of the yard, open where the path goes through and where the car stands. */
export function buildFence(parent: THREE.Object3D, placed: readonly PlacedBuilding[], radius: number, door: Door, kit: Kit, parked: Taken | null): void {
  const r = radius * 0.84;
  const gate = Math.atan2(door.nz, door.nx);
  const spots: { x: number; z: number; turn: number }[] = [];
  for (let a = gate - 1.25; a < gate + 1.25; a += 0.42 / r) {
    const [x, z] = [r * Math.cos(a), r * Math.sin(a)];
    if (parked && Math.hypot(parked.x - x, parked.z - z) < 2.6) continue;
    if (clear(placed, door, x, z, 0.7)) spots.push({ x, z, turn: Math.PI / 2 - a });
  }
  const along = (y: number, size: Triple): Part[] => spots.map(({ x, z, turn }) => ({ at: [x, y, z], size, turn }));
  many(parent, kit.keep, kit.box, kit.picket, [...along(0.5, [0.16, 1, 0.06]), ...along(0.74, [0.46, 0.1, 0.05]), ...along(0.32, [0.46, 0.1, 0.05])], true);
  many(parent, kit.keep, kit.box, kit.snow, along(1.04, [0.2, 0.09, 0.12]), true);
}

/** How high an old street lamp's flame is. */
export const LAMP_HEIGHT = 3.45;

export function buildLamp(x: number, z: number, kit: Kit): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const add = (geom: THREE.BufferGeometry, mat: THREE.Material, y: number, size: Triple) => {
    const m = new THREE.Mesh(geom, mat);
    m.position.y = y;
    m.scale.set(...size);
    m.castShadow = mat !== kit.lit;
    g.add(m);
  };
  const pole = kit.keep(new THREE.CylinderGeometry(0.5, 0.8, 1, 10));
  add(pole, kit.iron, 1.6, [0.13, 3.2, 0.13]);
  add(kit.box, kit.lit, LAMP_HEIGHT, [0.3, 0.42, 0.3]);
  add(kit.cone, kit.iron, 3.82, [0.34, 0.3, 0.34]);
  add(kit.cone, kit.snow, 3.9, [0.33, 0.24, 0.33]);
  const halo = new THREE.Sprite(kit.haze);
  halo.position.y = LAMP_HEIGHT;
  halo.scale.set(4.6, 4.6, 1);
  g.add(halo);
  return g;
}

/** The scarves of a family of snowmen. */
const SCARVES = ['#b23a2e', '#2f6a8f', '#e0a526', '#3f7a4c'] as const;

/** A snowman in a scarf, looking at the viewer. */
export function snowman(kit: Kit, nth = 0): THREE.Group {
  const g = new THREE.Group();
  const add = (geom: THREE.BufferGeometry, mat: THREE.Material, at: Triple, size: Triple, tip = 0) => {
    const m = new THREE.Mesh(geom, mat);
    m.position.set(...at);
    m.scale.set(...size);
    m.rotation.x = tip;
    m.castShadow = true;
    g.add(m);
  };
  add(kit.ball, kit.snow, [0, 0.55, 0], [0.68, 0.62, 0.68]);
  add(kit.ball, kit.snow, [0, 1.35, 0], [0.48, 0.46, 0.48]);
  add(kit.ball, kit.snow, [0, 1.98, 0], [0.34, 0.34, 0.34]);
  add(kit.keep(new THREE.TorusGeometry(0.33, 0.09, 8, 20)), kit.paint(SCARVES[nth] ?? SCARVES[0]), [0, 1.68, 0], [1, 1, 1], Math.PI / 2);
  add(kit.cone, kit.keep(new THREE.MeshStandardMaterial({ color: '#e8782a', roughness: 0.8 })), [0, 1.98, 0.5], [0.07, 0.4, 0.07], Math.PI / 2);
  for (const x of [-0.12, 0.12]) add(kit.ball, kit.edge, [x, 2.08, 0.3], [0.05, 0.05, 0.05]);
  add(kit.keep(new THREE.CylinderGeometry(0.24, 0.24, 0.36, 16)), kit.edge, [0, 2.42, 0], [1, 1, 1]);
  add(kit.keep(new THREE.CylinderGeometry(0.4, 0.4, 0.05, 16)), kit.edge, [0, 2.25, 0], [1, 1, 1]);
  return g;
}

/** A hare sitting in the snow, its ears up. */
export function hare(kit: Kit): THREE.Group {
  const g = new THREE.Group();
  const fur = kit.keep(new THREE.MeshStandardMaterial({ color: '#c9bfb4', roughness: 1 }));
  const add = (x: number, y: number, z: number, size: Triple, mat = fur, tip = 0, side = 0) => {
    const m = new THREE.Mesh(kit.ball, mat);
    m.position.set(x, y, z);
    m.scale.set(...size);
    m.rotation.set(tip, 0, side);
    m.castShadow = true;
    g.add(m);
  };
  add(0, 0.34, -0.12, [0.27, 0.33, 0.38], fur, -0.3);
  add(0, 0.72, 0.18, [0.18, 0.18, 0.22]);
  for (const s of [-1, 1]) {
    add(s * 0.08, 1.08, 0.08, [0.055, 0.27, 0.035], fur, -0.15, -s * 0.16);
    add(s * 0.14, 0.76, 0.32, [0.028, 0.034, 0.028], kit.iron);
    add(s * 0.13, 0.1, 0.22, [0.08, 0.09, 0.2]);
  }
  add(0, 0.3, -0.5, [0.12, 0.12, 0.12], kit.snow);
  return g;
}
