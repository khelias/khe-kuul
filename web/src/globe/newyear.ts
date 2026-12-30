// The turn of the year, for a house that was sent: fireworks in the globe in place of the northern lights, and a greeting.

export type Greeting = 'before' | 'after';

/** Which side of midnight it is on the visitor's own clock, from 30 December to 5 January; null the rest of the year. */
export function newYear(now: Date): Greeting | null {
  const [month, day] = [now.getMonth(), now.getDate()];
  if (month === 11 && day >= 30) return 'before';
  return month === 0 && day <= 5 ? 'after' : null;
}

/** Shells that open one after another behind the house: a ring of sparks each, which fly out, sink and go out. */
export const fireworks = `uniform float time; uniform float level; varying vec3 vN; varying vec3 vP;
float rnd(float n) { return fract(sin(n * 91.345) * 47453.5453); }
vec3 shell(vec2 p, float i) {
  float every = 2.2 + 0.35 * i;
  float turn = time / every + i * 0.37;
  float t = fract(turn) * every; float n = floor(turn) * 7.0 + i * 13.0;
  vec2 at = vec2(-0.7 + 1.4 * fract(i * 0.618) + 0.3 * (rnd(n) - 0.5), 0.36 + 0.30 * rnd(n + 1.0));
  float hue = rnd(n + 2.0);
  vec3 c = hue < 0.3 ? vec3(1.0, 0.66, 0.22) : hue < 0.52 ? vec3(1.0, 0.20, 0.26) : hue < 0.74 ? vec3(0.30, 0.62, 1.0) : hue < 0.88 ? vec3(0.28, 1.0, 0.55) : vec3(0.95, 0.40, 1.0);
  // it climbs first, a spark with a short tail
  float up = 0.5;
  if (t < up) {
    vec2 q = p - vec2(at.x, mix(-0.1, at.y, 1.0 - (1.0 - t / up) * (1.0 - t / up)));
    float tail = smoothstep(-0.16, 0.0, q.y) * step(q.y, 0.0);
    return vec3(1.0, 0.8, 0.5) * exp(-abs(q.x) * 260.0) * tail * 0.7;
  }
  t -= up;
  vec2 q = p - at + vec2(0.0, 0.07 * t * t);
  float d = length(q);
  // nothing of it is left, or none of it is here
  if (t > 1.7 || d > 0.55) return vec3(0.0);
  float fade = exp(-t * 1.35) * (1.0 - smoothstep(1.1, 1.7, t));
  float size = (0.26 + 0.14 * rnd(n + 4.0)) * (1.0 - exp(-t * 3.4));
  float turned = atan(q.y, q.x) + rnd(n) * 6.0;
  vec3 sum = c * 0.35 * exp(-t * 9.0) * exp(-d * d * 30.0);
  for (int k = 0; k < 3; k++) {
    float ring = float(k);
    float many = 22.0 - 6.0 * ring; float far = size * (1.0 - 0.31 * ring);
    float slot = 6.283 / many; float a = turned + ring * 0.4;
    float id = floor(a / slot);
    float off = a - (id + 0.5) * slot;
    // the same spark on both sides of where the angle starts again
    id = mod(id, many);
    vec2 s = vec2(d * cos(off) - far * (0.93 + 0.07 * rnd(id + n)), d * sin(off));
    // drawn out along its way while it is fast
    s.x *= s.x < 0.0 ? mix(0.16, 0.6, smoothstep(0.0, 1.2, t)) : 1.0;
    float flicker = 0.7 + 0.3 * sin(time * 31.0 + id * 5.0);
    sum += mix(c, vec3(1.0), 0.3 * exp(-t * 3.0)) * flicker * exp(-dot(s, s) * 16000.0) * 1.5;
    sum += c * exp(-dot(s, s) * 1500.0) * 0.28;
  }
  return sum * fade;
}
void main() {
  vec2 p = vec2(atan(vP.x, -vP.z), vP.y);
  vec3 c = vec3(0.0);
  for (int i = 0; i < 6; i++) c += shell(p, float(i));
  gl_FragColor = vec4(c * level * 2.0, 1.0);
}`;
