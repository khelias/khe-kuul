// The ball itself: the room seen through its water, its reflections, the northern lights and the flurry inside it.
import * as THREE from 'three';
import { fireworks } from './newyear.ts';
import { GROUND } from './place.ts';

const vertexShader = `varying vec3 vN; varying vec3 vP;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;

/** The back of the ball: a ray bent by the front of the glass, through the water and out of its back, so the room is upside down. */
const throughWater = `uniform samplerCube room; varying vec3 vN; varying vec3 vP;
void main() {
  vec3 d = normalize(vP - cameraPosition);
  float b = dot(cameraPosition, d); float h = b * b - dot(cameraPosition, cameraPosition) + 1.0;
  vec3 front = cameraPosition + d * (-b - sqrt(max(h, 0.0)));
  vec3 a = refract(d, normalize(front), 1.0 / 1.33);
  vec3 back = front + a * (-2.0 * dot(front, a));
  vec3 o = refract(a, -normalize(back), 1.33);
  if (dot(o, o) < 0.01) o = reflect(a, -normalize(back));
  vec3 c = textureCube(room, o, 2.5).rgb;
  c = mix(c, vec3(0.035, 0.07, 0.17), 0.45) * 0.72 + vec3(0.02, 0.04, 0.10) * smoothstep(-0.4, 0.9, vP.y);
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const reflections = `uniform samplerCube room; varying vec3 vN; varying vec3 vP;
void main() {
  vec3 n = normalize(vN); vec3 d = normalize(vP - cameraPosition);
  float c = max(dot(n, -d), 0.0);
  float f = 0.035 + 0.965 * pow(1.0 - c, 5.0);
  vec3 r = reflect(d, n);
  vec3 seen = textureCube(room, r, 0.0).rgb;
  // at its very edge a ball bends all of the room into a thin line
  float edge = smoothstep(0.34, 0.0, c);
  vec3 bent = textureCube(room, vec3(-n.x, -n.y, -0.6), 1.0).rgb;
  float a = clamp(edge * 0.75 + max(max(seen.r, seen.g), seen.b) * f * 1.2, 0.0, 1.0);
  gl_FragColor = vec4((seen * f * 1.5 + bent * edge * 0.5) / max(a, 0.02), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const northernLights = `uniform float time; uniform float level; varying vec3 vN; varying vec3 vP;
float band(float a, float h, float shift, float speed) {
  float wave = 0.10 * sin(a * 3.0 + shift + time * speed) + 0.05 * sin(a * 7.0 - time * speed * 1.7 + shift);
  float foot = h - 0.18 - wave;
  float rays = 0.62 + 0.38 * sin(a * 34.0 + 5.0 * sin(a * 5.0 + time * 0.35) + shift);
  return smoothstep(0.0, 0.05, foot) * exp(-foot * (4.2 + 2.0 * rays)) * rays;
}
void main() {
  float a = atan(vP.x, -vP.z); float h = vP.y;
  float light = band(a, h, 0.0, 0.32) + band(a, h + 0.12, 2.1, 0.23) * 0.7;
  vec3 c = mix(vec3(0.10, 0.95, 0.50), vec3(0.45, 0.25, 0.95), clamp((h - 0.32) * 1.7, 0.0, 1.0));
  gl_FragColor = vec4(c * light * smoothstep(1.35, 0.3, abs(a)) * level * 0.75, 1.0);
}`;

/** The globe snowed under: night in its water, a drift as high as a house and thick snowfall over it. Under it one house is taken
 * out and another put in; `warm` is the light of whoever is at home there. As `thick` falls the drift is torn up from its crest, goes
 * round in the water as powder in front of the house and behind it, and thins until the house stands clear. */
const snowedUnder = `uniform float thick; uniform float warm; uniform float time; uniform bool still; varying vec3 vN; varying vec3 vP;
float rnd(vec2 n) { return fract(sin(dot(n, vec2(41.37, 289.13))) * 45758.5453); }
float flakes(vec2 p, float many, float speed, float big) {
  p.x += 0.035 * sin(p.y * 5.0 + time * 0.9 + many);
  vec2 q = p * many + vec2(time * speed * 0.22, time * speed);
  vec2 cell = floor(q);
  vec2 at = 0.22 + 0.56 * vec2(rnd(cell), rnd(cell + 17.0));
  float size = big * (0.45 + 0.55 * rnd(cell + 5.0));
  return smoothstep(size, size * 0.35, length(fract(q) - at)) * step(0.12, rnd(cell + 31.0));
}
/** The same without a sine, which phones are slow at: the powder asks for it a hundred times a pixel. */
float quick(vec2 n) { vec3 q = fract(n.xyx * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float soft(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(quick(i), quick(i + vec2(1.0, 0.0)), f.x), mix(quick(i + vec2(0.0, 1.0)), quick(i + 1.0), f.x), f.y);
}
float cloudy(vec2 p) {
  float sum = 0.0; float part = 0.57;
  for (int i = 0; i < 3; i++) { sum += part * soft(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.7; part *= 0.5; }
  return sum;
}
/** How far the water has turned. */
float turned(float gone) { return 5.2 * (1.0 - exp(-1.9 * gone)); }
/** Powder on the water's round, seen at the angle a: x how thick it is there, y how much light falls on it. */
vec2 powder(float a, float y, float gone) {
  a += turned(gone);
  vec2 q = vec2(a * 1.15, y * 3.0 - a * 0.5 - 1.6 * gone);
  q += 0.55 * vec2(cloudy(q * 0.9 + 5.0), cloudy(q * 0.9 + 11.0));
  float here = cloudy(q * 1.25);
  float edge = mix(-0.05, 0.80, smoothstep(0.08, 1.0, gone));
  float lit = clamp(0.42 + 3.2 * (here - cloudy(q * 1.25 + vec2(-0.10, 0.18))), 0.0, 1.0);
  return vec2(smoothstep(edge, edge + 0.40, here), lit);
}
/** The coarser snow that flies with it, drawn out by its speed. */
float flying(float a, float y, float gone) {
  a += 1.25 * turned(gone);
  float slow = 1.0 + 1.3 * (1.0 - smoothstep(0.0, 0.8, gone));
  float some = 0.0;
  for (int i = 0; i < 4; i++) {
    float k = float(i);
    vec2 q = vec2(a * (8.0 + 7.0 * k) / slow, y * (10.0 + 9.0 * k) - a * (3.4 - 0.8 * k) - gone * 6.0 + k * 7.3);
    vec2 cell = floor(q);
    float size = 0.07 + 0.19 * pow(rnd(cell + 9.0), 3.0);
    some += smoothstep(size, size * 0.3, length(fract(q) - 0.28 - 0.44 * vec2(rnd(cell + 1.0), rnd(cell + 23.0)))) * step(0.35, rnd(cell + 41.0));
  }
  return min(1.0, some);
}
void main() {
  // where the eye's ray passes the middle of the ball: flat, so that snow falls straight down
  vec3 d = normalize(vP - cameraPosition);
  vec3 off = cameraPosition - d * dot(cameraPosition, d);
  vec2 p = vec2(off.x, off.y);
  float gone = still ? 0.0 : 1.0 - thick;
  float torn = smoothstep(0.0, 0.26, gone);
  vec3 c = mix(vec3(0.075, 0.12, 0.27), vec3(0.02, 0.04, 0.115), smoothstep(-0.3, 0.8, p.y));
  // the drift, a hill of rounded shoulders
  float lumps = torn > 0.0 ? cloudy(p * vec2(4.0, 5.0) - vec2(0.0, gone * 9.0)) : 0.0;
  float top = 0.13 - 0.42 * p.x * p.x + 0.05 * sin(p.x * 4.3 + 0.9) + 0.018 * sin(p.x * 11.0) + torn * 0.9 * (lumps - 0.3);
  float deep = top - p.y;
  float drift = smoothstep(-0.008, 0.012 + 0.12 * torn, deep) * smoothstep(1.8 * torn - 0.12, 1.8 * torn + 0.04, deep + lumps * 0.8 + 0.08);
  vec3 snow = mix(vec3(0.50, 0.60, 0.86), vec3(0.10, 0.15, 0.32), smoothstep(0.0, 0.52, deep + 0.10 * p.x));
  snow *= 0.94 + 0.12 * rnd(floor(p * 190.0));
  // the light under it, seen best where the snow is thin
  vec2 l = p - vec2(0.0, -0.13);
  float near = exp(-dot(l, l) * 11.0);
  float wide = exp(-dot(l, l) * 5.0);
  c += vec3(0.75, 0.34, 0.09) * warm * wide * 0.5;
  snow = mix(snow, vec3(1.15, 0.56, 0.17), warm * near * 0.88);
  // and its chimney comes up out of it
  vec2 k = vec2(p.x - 0.13, p.y - (0.055 + 0.17 * smoothstep(0.1, 0.9, warm)));
  vec3 brick = vec3(0.24, 0.075, 0.05) * (0.75 + 0.35 * step(0.16, fract(k.y * 46.0))) * (k.x < 0.0 ? 1.0 : 0.62);
  brick = mix(brick, vec3(0.62, 0.70, 0.92), smoothstep(0.034, 0.040, k.y + 0.006 * cos(k.x * 55.0)));
  float stack = smoothstep(0.036, 0.032, abs(k.x)) * smoothstep(0.058, 0.052, k.y) * step(-0.2, k.y) * step(0.02, warm);
  c = mix(c, brick, stack * (1.0 - torn));
  c = mix(c, snow, drift);
  float fall = flakes(p, 24.0, 2.1, 0.15) * 0.55 + flakes(p + 3.1, 15.0, 1.9, 0.17) * 0.75 + (flakes(p + 7.7, 9.0, 1.7, 0.16) + flakes(p + 1.3, 5.5, 1.5, 0.13)) * 0.95;
  c = mix(c, vec3(0.80, 0.86, 1.0), min(1.0, fall) * (1.0 - 0.35 * drift));
  // the night goes while the powder is thickest, so nobody sees it go
  float hidden = still ? smoothstep(0.0, 1.0, thick) : 1.0 - smoothstep(0.14, 0.34, gone);
  if (gone > 0.0 && gone < 1.0) {
    float a = asin(clamp(p.x / sqrt(max(0.05, 1.0 - p.y * p.y)), -1.0, 1.0));
    // thrown up from the drift, it reaches the top of the ball in a third of a second
    float plume = 1.5 * soft(vec2(p.x * 3.4 + 2.0, gone * 5.0)) + 0.5 * soft(vec2(p.x * 11.0, p.y * 6.0 - gone * 30.0));
    float reach = smoothstep(0.0, 0.45, gone * 12.0 * (0.55 + 0.6 * plume) - 0.62 - p.y);
    float last = 1.0 - smoothstep(0.80, 1.0, gone);
    vec2 behind = powder(3.1416 - a, p.y, gone); vec2 before = powder(a, p.y, gone);
    for (int i = 0; i < 2; i++) {
      vec2 it = i == 0 ? behind : before;
      vec3 white = mix(vec3(0.055, 0.09, 0.23), vec3(0.52, 0.62, 0.92), it.y * it.y * 0.8 + it.y * 0.2) * (i == 0 ? 0.7 : 1.0);
      white = mix(white, vec3(1.15, 0.52, 0.15) * (0.35 + 0.65 * it.y), warm * wide * 0.75);
      float grains = flying(i == 0 ? 3.1416 - a : a, p.y, gone) * (i == 0 ? 0.6 : 0.95);
      white = mix(white, vec3(0.86, 0.91, 1.0), grains);
      float much = max(it.x * (i == 0 ? 0.8 : 0.94), grains * (1.0 - smoothstep(0.35, 0.9, gone))) * reach * last;
      float all = much + hidden * (1.0 - much);
      c = mix(c * hidden, white, much) / max(all, 0.001);
      hidden = all;
    }
  }
  gl_FragColor = vec4(c, hidden);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export interface Glass {
  /** whether a line of sight meets the ball */
  hit(ray: THREE.Raycaster): boolean;
  /** northern lights, or with `festive` fireworks, 0 to 1 */
  sky(level: number, time: number, festive: boolean): void;
  /** how much of the inside the night hides, and how much light comes through it, both 0 to 1 */
  flurry(thick: number, warm: number, time: number, roll: number): void;
}

export function buildGlass(scene: THREE.Scene, room: THREE.Texture, still: boolean): Glass {
  const ball = new THREE.SphereGeometry(1, 96, 64);
  const add = (geom: THREE.BufferGeometry, mat: THREE.Material, order: number) => {
    const m = new THREE.Mesh(geom, mat);
    m.renderOrder = order;
    scene.add(m);
    return m;
  };
  const uniforms = { room: { value: room } };
  add(ball, new THREE.ShaderMaterial({ uniforms, side: THREE.BackSide, depthWrite: false, vertexShader, fragmentShader: throughWater }), -1);
  const front = add(ball, new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, vertexShader, fragmentShader: reflections }), 5);

  const night = { time: { value: 0 }, level: { value: 0 } };
  const shining = (fragmentShader: string) => new THREE.ShaderMaterial({
    uniforms: night, transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, vertexShader, fragmentShader,
  });
  const [quiet, loud] = [shining(northernLights), shining(fireworks)];
  const lights = add(new THREE.SphereGeometry(0.97, 64, 48), quiet, 0);
  const dusk = { thick: { value: 1 }, warm: { value: 0 }, time: { value: 0 }, still: { value: still } };
  const cloud = add(
    new THREE.SphereGeometry(0.985, 64, 48, 0, Math.PI * 2, 0, Math.acos(-GROUND)),
    new THREE.ShaderMaterial({ uniforms: dusk, transparent: true, depthTest: false, depthWrite: false, vertexShader, fragmentShader: snowedUnder }),
    3.5,
  );
  return {
    hit: (ray) => ray.intersectObject(front).length > 0,
    sky(level, time, festive) {
      lights.material = festive ? loud : quiet;
      night.level.value = level;
      night.time.value = time;
      lights.visible = level > 0;
    },
    flurry(thick, warm, time, roll) {
      dusk.warm.value = warm;
      dusk.time.value = time;
      dusk.thick.value = thick;
      // its rim stays on the ground of a globe that leans
      cloud.rotation.z = roll;
      cloud.visible = thick > 0.001;
    },
  };
}
