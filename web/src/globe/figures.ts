// How what people have in their yard (company.ts) looks. All but the car are larger than they are, or a phone would not show them.
import * as THREE from 'three';
import type { Triple } from '@khelias/geo/house/parts';
import type { Own } from './company.ts';
import type { Kit } from './kit.ts';

type Add = (geom: THREE.BufferGeometry, mat: THREE.Material, at: Triple, size: Triple, tip?: number, side?: number) => void;
function group(): { g: THREE.Group; add: Add } {
  const g = new THREE.Group();
  return {
    g,
    add(geom, mat, at, size, tip = 0, side = 0) {
      const m = new THREE.Mesh(geom, mat);
      m.position.set(...at);
      m.scale.set(...size);
      m.rotation.set(tip, 0, side);
      m.castShadow = true;
      g.add(m);
    },
  };
}

/** A dog sitting, its tongue out and a red collar on. */
function dog(kit: Kit): THREE.Group {
  const { g, add } = group();
  const [coat, dark] = [kit.paint('#b9823f'), kit.paint('#7a4c22')];
  add(kit.ball, coat, [0, 0.42, -0.14], [0.3, 0.42, 0.36], -0.42);
  add(kit.ball, kit.white, [0, 0.55, 0.1], [0.19, 0.3, 0.17], -0.2);
  add(kit.ball, coat, [0, 1.02, 0.14], [0.26, 0.25, 0.27]);
  add(kit.ball, kit.white, [0, 0.95, 0.38], [0.13, 0.11, 0.19]);
  add(kit.ball, kit.iron, [0, 1.0, 0.56], [0.055, 0.045, 0.045]);
  add(kit.ball, kit.scarf, [0, 0.87, 0.5], [0.05, 0.075, 0.03], 0.3);
  add(kit.keep(new THREE.TorusGeometry(0.19, 0.045, 8, 18)), kit.scarf, [0, 0.8, 0.09], [1, 1, 1], Math.PI / 2 - 0.25);
  add(kit.ball, coat, [0.12, 0.62, -0.52], [0.07, 0.3, 0.07], -0.7, -0.35);
  for (const s of [-1, 1]) {
    add(kit.ball, dark, [s * 0.25, 1.0, 0.08], [0.07, 0.21, 0.13], 0, s * 0.2);
    add(kit.ball, kit.iron, [s * 0.1, 1.1, 0.36], [0.034, 0.038, 0.03]);
    add(kit.ball, coat, [s * 0.13, 0.28, 0.16], [0.075, 0.3, 0.085]);
    add(kit.ball, kit.white, [s * 0.13, 0.06, 0.23], [0.09, 0.07, 0.13]);
    add(kit.ball, coat, [s * 0.27, 0.16, 0.0], [0.13, 0.17, 0.27]);
  }
  return g;
}

/** A cat sitting, its tail up. */
function cat(kit: Kit): THREE.Group {
  const { g, add } = group();
  const coat = kit.paint('#59565c');
  add(kit.ball, coat, [0, 0.32, -0.08], [0.2, 0.34, 0.25], -0.3);
  add(kit.ball, kit.white, [0, 0.4, 0.09], [0.12, 0.2, 0.11], -0.2);
  add(kit.ball, coat, [0, 0.76, 0.1], [0.21, 0.185, 0.19]);
  add(kit.ball, kit.white, [0, 0.7, 0.26], [0.085, 0.06, 0.06]);
  add(kit.ball, kit.scarf, [0, 0.725, 0.32], [0.022, 0.016, 0.016]);
  const tail = new THREE.CatmullRomCurve3([[0.1, 0.08, -0.28], [0.3, 0.2, -0.38], [0.38, 0.55, -0.34], [0.3, 0.85, -0.3]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  add(kit.keep(new THREE.TubeGeometry(tail, 14, 0.05, 7)), coat, [0, 0, 0], [1, 1, 1]);
  for (const s of [-1, 1]) {
    add(kit.cone, coat, [s * 0.12, 0.97, 0.08], [0.075, 0.17, 0.055], 0, -s * 0.2);
    add(kit.ball, kit.brass, [s * 0.08, 0.79, 0.265], [0.034, 0.036, 0.024]);
    add(kit.ball, kit.white, [s * 0.08, 0.05, 0.18], [0.06, 0.05, 0.09]);
  }
  return g;
}

/** A shape cut out of `wide` metres, its edges rounded; x is the way it goes and y up. */
function slab(kit: Kit, outline: readonly (readonly [number, number])[], wide: number, round: number): THREE.BufferGeometry {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  const made = new THREE.ExtrudeGeometry(shape, { depth: wide - 2 * round, bevelEnabled: true, bevelThickness: round, bevelSize: round, bevelSegments: 3 });
  return kit.keep(made.translate(0, 0, -(wide / 2 - round)));
}

/** A family car under a night's snow, its nose to the right of who looks at it. */
function car(kit: Kit): THREE.Group {
  const { g, add } = group();
  const one: Triple = [1, 1, 1];
  const body = kit.keep(new THREE.MeshStandardMaterial({ color: '#b0392c', roughness: 0.32, metalness: 0.25, envMapIntensity: 1.2 }));
  add(slab(kit, [[-1.95, 0.42], [-1.95, 0.95], [-1.75, 1.0], [0.75, 0.98], [1.75, 0.84], [1.95, 0.7], [1.95, 0.42]], 1.72, 0.1), body, [0, 0, 0], one);
  add(slab(kit, [[-1.72, 1.0], [-1.45, 1.48], [0.05, 1.5], [0.78, 1.0]], 1.5, 0.08), kit.dark, [0, 0, 0], one);
  add(slab(kit, [[-1.45, 1.52], [-1.38, 1.6], [0, 1.6], [0.1, 1.52]], 1.46, 0.09), kit.snow, [0, 0.03, 0], one);
  add(slab(kit, [[0.95, 0.99], [1.0, 1.04], [1.6, 0.94], [1.62, 0.89]], 1.4, 0.04), kit.snow, [0, 0.02, 0], one);
  const wheel = kit.keep(new THREE.CylinderGeometry(0.34, 0.34, 0.22, 18));
  for (const z of [-0.78, 0.78]) {
    for (const x of [-1.22, 1.2]) {
      add(wheel, kit.iron, [x, 0.34, z], one, Math.PI / 2);
      add(wheel, kit.steel, [x, 0.34, z * 1.02], [0.55, 1.02, 0.55], Math.PI / 2);
    }
    add(kit.ball, kit.lit, [2.0, 0.72, z * 0.72], [0.06, 0.09, 0.16]);
    add(kit.ball, kit.scarf, [-2.02, 0.8, z * 0.78], [0.05, 0.09, 0.13]);
  }
  return g;
}

/** A wooden sledge with a string to pull it by. */
function sledge(kit: Kit): THREE.Group {
  const { g, add } = group();
  const [wood, red] = [kit.paint('#c08a4e'), kit.scarf];
  const runner = new THREE.CatmullRomCurve3([[-0.75, 0.05], [0.4, 0.05], [0.72, 0.16], [0.8, 0.4], [0.62, 0.52]].map(([x = 0, y = 0]) => new THREE.Vector3(x, y, 0)));
  const bent = kit.keep(new THREE.TubeGeometry(runner, 24, 0.04, 6));
  for (const z of [-0.27, 0.27]) {
    add(bent, red, [0, 0, z], [1, 1, 1]);
    for (const x of [-0.5, 0.3]) add(kit.box, wood, [x, 0.2, z], [0.06, 0.3, 0.05]);
  }
  for (const z of [-0.26, -0.09, 0.09, 0.26]) add(kit.box, wood, [-0.08, 0.37, z], [1.3, 0.05, 0.13]);
  const string = new THREE.CatmullRomCurve3([[0.62, 0.5, -0.27], [1.0, 0.15, -0.15], [1.15, 0.06, 0.05], [1.0, 0.15, 0.2], [0.62, 0.5, 0.27]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  add(kit.keep(new THREE.TubeGeometry(string, 20, 0.018, 5)), kit.iron, [0, 0, 0], [1, 1, 1]);
  return g;
}

/** Each of them: how it is made, how much larger than life, the room it needs on each side, and how it is turned to the viewer. */
export const FIGURES: Record<Own, { make: (kit: Kit) => THREE.Group; scale: number; gap: number; turn: number }> = {
  car: { make: car, scale: 1, gap: 1.9, turn: -0.35 },
  dog: { make: dog, scale: 1.45, gap: 0.8, turn: 0.35 },
  cat: { make: cat, scale: 1.5, gap: 0.7, turn: -0.4 },
  sledge: { make: sledge, scale: 1.5, gap: 1, turn: 0.5 },
};
