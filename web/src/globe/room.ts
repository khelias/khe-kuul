// Where the globe stands: a windowsill at dusk, out of focus, with an advent candle arch behind it.
import * as THREE from 'three';
import { picture } from '@khelias/geo/house/picture';
import { seeded } from '@khelias/geo/house/random';

/** The window as a camera close to the globe sees it: only light and colour, nothing sharp. */
function dusk(): THREE.CanvasTexture {
  const random = seeded('dusk');
  // drawn small and stretched, which blurs it
  const far = picture(96, 96, (f) => {
  const sky = f.createLinearGradient(0, 0, 0, 96);
  for (const [at, color] of [[0, '#0b1836'], [0.34, '#1d356b'], [0.56, '#5674ad'], [0.66, '#c79a8c'], [0.7, '#7f86ab'], [0.76, '#2b3b63'], [1, '#141c36']] as const) sky.addColorStop(at, color);
  f.fillStyle = sky;
  f.fillRect(0, 0, 96, 96);
  f.fillStyle = '#16233f';
  for (let x = -4; x < 100; x += 2) f.fillRect(x, 68 - 3 * Math.sin(x / 9) - random() * 3, 5, 14);
  });
  const near = picture(1024, 1024, (n) => {
  n.imageSmoothingQuality = 'high';
  n.drawImage(far.image, 0, 0, 1024, 1024);
  const light = (x: number, y: number, r: number, rgb: string, a: number) => {
    const g = n.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb},${String(a * 0.8)})`);
    g.addColorStop(0.82, `rgba(${rgb},${String(a)})`);
    g.addColorStop(0.93, `rgba(${rgb},${String(a * 0.75)})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    n.fillStyle = g;
    n.fillRect(x - r, y - r, 2 * r, 2 * r);
  };
  n.globalCompositeOperation = 'lighter';
  // the village across the field
  for (let i = 0; i < 46; i++) {
    const rgb = ['255,176,92', '255,206,140', '255,150,80', '190,205,255'][Math.floor(random() * 4)] ?? '255,176,92';
    light(random() * 1024, 640 + (random() - 0.5) * 70, 7 + random() * 15, rgb, 0.1 + random() * 0.28);
  }
  n.globalCompositeOperation = 'source-over';
  // the window's bars, far too close to the lens to be sharp
  const bar = (x: number, y: number, w: number, h: number) => {
    const up = h > w;
    const g = up ? n.createLinearGradient(x, 0, x + w, 0) : n.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, 'rgba(38,30,34,0)');
    g.addColorStop(0.3, 'rgba(38,30,34,0.92)');
    g.addColorStop(0.7, 'rgba(38,30,34,0.92)');
    g.addColorStop(1, 'rgba(38,30,34,0)');
    n.fillStyle = g;
    n.fillRect(x, y, w, h);
  };
  bar(196, 0, 64, 1024);
  bar(764, 0, 64, 1024);
  bar(0, 300, 1024, 56);
  // the candle arch: seven flames
  for (let i = 0; i < 7; i++) {
    const k = (i - 3) / 3;
    const [x, y] = [318 + k * 74, 628 - (1 - Math.abs(k)) * 96];
    light(x, y, 40, '255,140,50', 0.1);
    light(x, y, 14, '255,186,104', 0.85);
  }
  });
  // on a wide page the evening goes on, mirrored, to both sides
  near.wrapS = THREE.MirroredRepeatWrapping;
  return near;
}

/** Old varnished boards, their grain along the sill. */
function boards(): THREE.CanvasTexture {
  const random = seeded('sill');
  const wood = picture(1024, 512, (ctx) => {
  ctx.fillStyle = '#c39471';
  ctx.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 900; i++) {
    const y = random() * 512;
    const dark = random() < 0.6;
    ctx.strokeStyle = dark ? `rgba(28,14,8,${String(random() * 0.3)})` : `rgba(236,190,150,${String(random() * 0.2)})`;
    ctx.lineWidth = 0.6 + random() * 2.2;
    ctx.beginPath();
    const x = random() * 1024 - 200;
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + 150, y + random() * 8 - 4, x + 320, y + random() * 8 - 4, x + 260 + random() * 420, y + random() * 6 - 3);
    ctx.stroke();
  }
  });
  wood.wrapS = wood.wrapT = THREE.RepeatWrapping;
  return wood;
}

export interface Room {
  /** the room as the glass sees it */
  cube: THREE.CubeTexture;
  /** old boards, for the sill and the base */
  grain: THREE.Texture;
  /** Draws the reflections anew, after a phone took the drawing context away. */
  reflect(): void;
}

/** Builds the room around the globe and lights the scene with it. `floor` is where the sill lies. */
export function buildRoom(scene: THREE.Scene, renderer: THREE.WebGLRenderer, floor: number): Room {
  const view = dusk();
  const grain = boards();

  // what the glass, the brass and the snow reflect: the window behind, candles, a warm room in front
  const around = new THREE.Scene();
  const flat = (color: string | null, k = 1, map?: THREE.Texture) => {
    const m = new THREE.MeshBasicMaterial({ color: color ?? '#ffffff', ...(map && { map }), side: THREE.DoubleSide, toneMapped: false });
    m.color.multiplyScalar(k);
    return m;
  };
  const wall = (w: number, h: number, mat: THREE.Material, x: number, y: number, z: number, turn = 0, tip = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z);
    m.rotation.set(tip, turn, 0);
    around.add(m);
  };
  wall(14, 14, flat(null, 1.5, view), 0, 1.6, -5);
  wall(12, 12, flat('#1d1714'), 6, 0, 0, Math.PI / 2);
  wall(12, 12, flat('#1d1714'), -6, 0, 0, Math.PI / 2);
  wall(12, 12, flat('#6b4a36'), 0, 0, 6);
  wall(12, 12, flat('#2a1d16'), 0, 5, 0, 0, Math.PI / 2);
  wall(12, 12, flat('#4a2f1f'), 0, floor, 0, 0, Math.PI / 2);
  wall(5, 1.4, flat('#d98f55', 1.1), 0, 0.2, 5.6);
  const target = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const eye = new THREE.CubeCamera(0.1, 30, target);
  // two lamps that the brass and the varnish catch, but the glass would show as patches
  wall(1.1, 1.5, flat('#ffb668', 6), 5.2, 3.2, 2.4, -2);
  wall(0.4, 1.8, flat('#bcd0ff', 3), -5.2, 2.4, 1.2, 1.8);
  const lamps = around.children.slice(-2);
  const reflect = () => {
    for (const lamp of lamps) lamp.visible = false;
    eye.update(renderer, around);
    for (const lamp of lamps) lamp.visible = true;
    const soften = new THREE.PMREMGenerator(renderer);
    scene.environment = soften.fromScene(around, 0.03).texture;
    soften.dispose();
  };
  reflect();

  // the same window, really there behind the globe
  const wide = view.clone();
  wide.repeat.set(3, 1);
  wide.offset.set(1, 0);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(45, 15), new THREE.MeshBasicMaterial({ color: '#c4c4d0', map: wide, toneMapped: false, depthWrite: false }));
  back.position.set(0, 1.25, -7);
  back.renderOrder = -3;
  scene.add(back);
  scene.environmentIntensity = 0.5;
  return { cube: target.texture, grain, reflect };
}
