import * as THREE from 'three';
import type { Keep } from '@khelias/geo/house/parts';
import { GROUND } from './place.ts';
import { seeded } from '@khelias/geo/house/random';

const FLAKES = 8000;
const INSIDE = 0.955;
/** Seconds in which the water's eddies and its turning fall to a third. */
const CALM_S = 3.2;

export interface Snow {
  /** Moves the flakes; false once all of them lie still. */
  step(dt: number): boolean;
  /** `x` is the hand's way as the viewer sees it, `yaw` how far the globe is turned */
  shake(strength: number, x: number, y: number, yaw: number): void;
  /** Keeps the water turning and the snow up in it, for as long as this is called. */
  storm(): void;
  /** Throws up a drift as high as a house, all of it flakes that were not seen in it. */
  burst(): void;
}

/** Flakes in the water of a globe with radius 1: a shake whirls the water and it carries them, then they sink and settle. */
export function startSnow(parent: THREE.Object3D, sprite: THREE.Texture, gentle: boolean): Snow {
  const random = seeded('flakes');
  const at = new Float32Array(FLAKES * 3);
  const speed = new Float32Array(FLAKES * 3);
  const sink = new Float32Array(FLAKES);
  /** each a little out of step with its neighbours, so that a curtain of snow frays and does not clot */
  const own = Float32Array.from({ length: FLAKES }, () => (random() - 0.5) * 4.5);
  const floor = -GROUND + 0.004;
  // near and far, big and small; the big ones sink faster
  const size = Float32Array.from({ length: FLAKES }, () => 0.32 + 1.25 * random() ** 4);
  for (let i = 0; i < FLAKES; i++) {
    const a = random() * Math.PI * 2;
    // the first snow is already falling when the globe appears
    const y = floor + random() * 1.25;
    const r = Math.sqrt(random()) * Math.sqrt(Math.max(0, INSIDE * INSIDE - y * y));
    at.set([r * Math.cos(a), y, r * Math.sin(a)], i * 3);
    // far apart in how fast they sink, or all of them would come down as one hill
    sink[i] = 0.03 + 0.1 * random() + 0.03 * (size[i] ?? 0);
  }
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(at, 3);
  geometry.setAttribute('position', position);
  const material = new THREE.PointsMaterial({
    color: '#ffffff', size: 0.06, map: sprite, transparent: true, opacity: 0.95, depthWrite: false, sizeAttenuation: true,
  });
  geometry.setAttribute('grain', new THREE.BufferAttribute(size, 1));
  material.onBeforeCompile = (shader: { vertexShader: string }) => {
    shader.vertexShader = `attribute float grain;\n${shader.vertexShader.replace('gl_PointSize = size;', 'gl_PointSize = size * grain;')}`;
  };
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 4;
  parent.add(points);

  let time = 0;
  /** how wild the eddies are */
  let stir = 0;
  /** how fast the water turns round, radians a second */
  let whirl = 0;

  return {
    storm() {
      stir = Math.max(stir, gentle ? 0.3 : 0.95);
      const least = gentle ? 0.2 : 0.75;
      if (Math.abs(whirl) < least) whirl = whirl < 0 ? -least : least;
    },
    burst() {
      if (gentle) return;
      stir = 1.1;
      whirl = 1.7;
      for (let i = 0; i < FLAKES; i++) {
        if (random() < 0.3) continue;
        const k = i * 3;
        const a = random() * Math.PI * 2;
        const r = 0.82 * Math.sqrt(random());
        const [x, z] = [r * Math.cos(a), r * Math.sin(a)];
        at.set([x, floor + random() * Math.max(0.05, 0.42 - 0.5 * r * r), z], k);
        const up = 0.4 + 2.6 * random() ** 1.6;
        speed.set([x * 0.9 + (random() - 0.5) * 1.1, up, z * 0.9 + (random() - 0.5) * 1.1], k);
      }
    },
    step(dt) {
      time += dt;
      const calm = Math.exp(-dt / CALM_S);
      stir *= calm;
      whirl *= calm;
      const follow = 1 - Math.exp(-dt * 3.2);
      const eddy = stir * 0.34;
      let moving = false;
      for (let i = 0; i < FLAKES; i++) {
        const k = i * 3;
        // plain numbers: this runs eight thousand times a frame
        let x = at[k] ?? 0;
        let y = at[k + 1] ?? 0;
        let z = at[k + 2] ?? 0;
        let vx = speed[k] ?? 0;
        let vy = speed[k + 1] ?? 0;
        let vz = speed[k + 2] ?? 0;
        const lying = y <= floor + 0.0005 && vy <= 0;
        if (lying && stir < 0.2) continue;
        moving = true;
        // eddies that neither gather nor thin the snow, so that it drifts in curtains
        const o = own[i] ?? 0;
        const ex = Math.sin(4.1 * y + 1.1 * time + o) + Math.cos(3.3 * z - 0.8 * time - o);
        const ey = Math.sin(3.7 * z + 0.9 * time - o) + Math.cos(3.9 * x + 0.7 * time + o);
        const ez = Math.sin(3.5 * x - 1.0 * time + o) + Math.cos(4.3 * y + 0.8 * time + o);
        // the water turns as one and holds its flakes on their rounds; without that they would all be thrown to the glass
        const round = whirl * whirl * dt;
        // and by the glass it runs along it, a little inward
        const edge = Math.max(0, Math.sqrt(x * x + y * y + z * z) - 0.6) * stir * 2.2;
        vx += (-z * whirl + ex * eddy - x * edge + Math.sin(time * 1.1 + i) * 0.012 - vx) * follow - x * round;
        vy += (ey * eddy + (lying ? stir * 0.5 : 0) - Math.max(0, y) * edge - vy) * follow;
        vz += (x * whirl + ez * eddy - z * edge + Math.cos(time * 0.9 + i * 1.7) * 0.012 - vz) * follow - z * round;
        x += vx * dt;
        y += (vy - (sink[i] ?? 0.1)) * dt;
        z += vz * dt;
        const r = Math.sqrt(x * x + y * y + z * z);
        if (r > INSIDE) {
          const inward = INSIDE / r;
          x *= inward;
          y *= inward;
          z *= inward;
          const out = (vx * x + vy * y + vz * z) / (INSIDE * INSIDE);
          if (out > 0) {
            vx -= out * x;
            vy -= out * y;
            vz -= out * z;
          }
        }
        if (y < floor) {
          y = floor;
          vx = vy = vz = 0;
        }
        at[k] = x;
        at[k + 1] = y;
        at[k + 2] = z;
        speed[k] = vx;
        speed[k + 1] = vy;
        speed[k + 2] = vz;
      }
      if (moving) position.needsUpdate = true;
      return moving;
    },
    shake(strength, x, y, yaw) {
      const power = strength * (gentle ? 0.35 : 1);
      stir = Math.min(1.5, stir + power);
      const way = x === 0 ? Math.sign(whirl) || (random() < 0.5 ? -1 : 1) : Math.sign(x);
      whirl = Math.max(-1.7, Math.min(1.7, whirl + way * power * 1.25));
      for (let i = 0; i < FLAKES; i++) {
        const k = i * 3;
        // what lies on the ground is thrown up, what floats is only pushed along
        const lift = (at[k + 1] ?? 0) < floor + 0.02 ? 1 + 4.6 * random() : 0.5 * random();
        speed[k] = (speed[k] ?? 0) + ((random() - 0.5) * 2.4 + x * Math.cos(yaw) * 0.25) * power;
        speed[k + 1] = (speed[k + 1] ?? 0) + (lift + Math.abs(y) * 0.15) * power;
        speed[k + 2] = (speed[k + 2] ?? 0) + ((random() - 0.5) * 2.4 + x * Math.sin(yaw) * 0.25) * power;
      }
    },
  };
}

/** A thin smoke over a chimney at `mouth`, in the parent's metres. It drifts only while the globe is drawn. */
export function startSmoke(parent: THREE.Object3D, sprite: THREE.Texture, mouth: readonly [number, number, number], keep: Keep): (dt: number) => void {
  const PUFFS = 14;
  const RISE_M = 4.2;
  const at = new Float32Array(PUFFS * 3);
  const geometry = keep(new THREE.BufferGeometry());
  const position = new THREE.BufferAttribute(at, 3);
  geometry.setAttribute('position', position);
  const material = keep(new THREE.PointsMaterial({
    color: '#cfd8ea', size: 0.17, map: sprite, transparent: true, opacity: 0.34, depthWrite: false, sizeAttenuation: true,
  }));
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 3;
  parent.add(points);
  let time = 0;
  const step = (dt: number) => {
    time += dt * 0.16;
    for (let i = 0; i < PUFFS; i++) {
      const k = (i / PUFFS + time) % 1;
      at[i * 3] = mouth[0] + Math.sin(k * 5 + i) * 0.22 * k + k * k * 1.5;
      at[i * 3 + 1] = mouth[1] + k * RISE_M;
      at[i * 3 + 2] = mouth[2] + Math.cos(k * 4 + i * 2) * 0.2 * k;
    }
    position.needsUpdate = true;
  };
  step(0);
  return step;
}
