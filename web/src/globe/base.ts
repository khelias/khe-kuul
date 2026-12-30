// What the ball stands on: a turned, varnished base with a brass ring and a plate, on the windowsill.
import * as THREE from 'three';
import { picture } from '@khelias/geo/house/picture';
import { GROUND, VIEW } from './place.ts';

/** Where the windowsill lies under the ball's middle. */
export const FLOOR = -0.8;

/** The middle of the plate, and of what the button leaves of it for the address. */
const MIDDLE = { plain: 512, penned: 438 };

/** Brass with the address cut into it. */
function plateTexture(text: string, pen: boolean): THREE.CanvasTexture {
  return picture(1024, 192, (ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 1024, 192);
    ctx.strokeStyle = 'rgba(60,34,8,0.75)';
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, 988, 156);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const middle = pen ? MIDDLE.penned : MIDDLE.plain;
    let px = 104;
    const font = () => `400 ${String(px)}px 'Libre Caslon Text', Georgia, serif`;
    ctx.font = font();
    while (ctx.measureText(text).width > 760 && px > 40) {
      px -= 4;
      ctx.font = font();
    }
    let cut = text;
    for (const all = [...text]; ctx.measureText(cut).width > 760; cut = `${all.join('').trim()}…`) all.pop();
    ctx.fillStyle = 'rgba(255,244,214,0.9)';
    ctx.fillText(cut, middle, 105);
    ctx.fillStyle = '#1f0f02';
    ctx.fillText(cut, middle, 102);
    if (!pen) return;
    // a button after it, dark and round like the page's own: the plate is where the address is changed
    ctx.shadowColor = 'rgba(255,244,214,0.9)';
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = '#23160a';
    ctx.beginPath();
    ctx.arc(912, 96, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#ffffff';
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.lineWidth = 2;
    ctx.translate(878, 62);
    ctx.scale(2.8, 2.8);
    ctx.stroke(new Path2D('M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19zM14.5 6.5l3 3'));
  });
}

/** Heights are from the ground in the ball down to the sill. */
const PROFILE = [
  [0, FLOOR], [0.99, FLOOR], [1.015, FLOOR + 0.01], [1.02, FLOOR + 0.03], [1.015, FLOOR + 0.055], [0.985, FLOOR + 0.07], [0.965, FLOOR + 0.085],
  [0.962, FLOOR + 0.11], [0.955, FLOOR + 0.2], [0.94, FLOOR + 0.28], [0.935, FLOOR + 0.315], [0.95, FLOOR + 0.335], [0.972, FLOOR + 0.35],
  [0.978, FLOOR + 0.37], [0.972, FLOOR + 0.392], [0.95, -GROUND - 0.03], [0.9, -GROUND - 0.025], [0, -GROUND - 0.035],
] as const;

/** The base turns with the ball, so it goes into `globe`. Gives back its wood, its plate and what writes the address
 * on it, with or without the pen that says it can be changed; `again` is called when the plate looks different without having been written on. */
export function buildBase(globe: THREE.Object3D, grain: THREE.Texture, again: () => void): { body: THREE.Mesh; plate: THREE.Mesh; write: (label: string, pen?: boolean) => void } {
  const wood = new THREE.MeshPhysicalMaterial({ color: '#94401f', map: grain, roughness: 0.42, clearcoat: 0.9, clearcoatRoughness: 0.12, envMapIntensity: 1.5 });
  const body = new THREE.Mesh(new THREE.LatheGeometry(PROFILE.map(([x, y]) => new THREE.Vector2(x, y)), 128), wood);
  globe.add(body);
  // felt under it, seen when it is lifted
  const felt = new THREE.Mesh(new THREE.RingGeometry(0, 0.985, 64), new THREE.MeshBasicMaterial({ color: '#0b0709' }));
  felt.rotation.x = Math.PI / 2;
  felt.position.y = FLOOR - 0.002;
  globe.add(felt);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.944, 0.013, 14, 128),
    new THREE.MeshStandardMaterial({ color: '#d9a441', roughness: 0.26, metalness: 1, envMapIntensity: 2.4 }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -GROUND - 0.018;
  globe.add(ring);

  const brass = new THREE.MeshStandardMaterial({ color: '#f0c468', roughness: 0.42, metalness: 0.5, envMapIntensity: 3.2 });
  const half = 0.5;
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.952, 0.974, 0.18, 48, 1, true, -half, 2 * half), brass);
  plate.position.y = FLOOR + 0.195;
  plate.rotation.y = VIEW;
  globe.add(plate);
  let written = '';
  let penned = true;
  const draw = () => {
    brass.map?.dispose();
    brass.map = plateTexture(written, penned);
    brass.needsUpdate = true;
  };
  // a canvas does not draw itself again when its font arrives
  document.fonts.load("400 100px 'Libre Caslon Text'", 'Sinu aadress šž').then(
    () => {
      if (!written) return;
      draw();
      again();
    },
    () => undefined,
  );
  const write = (label: string, pen = true) => {
    if (label === written && pen === penned) return;
    written = label;
    penned = pen;
    draw();
  };
  return { body, plate, write };
}

export function buildSill(sill: THREE.Object3D, grain: THREE.Texture, spot: THREE.Texture): void {
  const map = grain.clone();
  map.repeat.set(4.7, 8);
  const lay = (w: number, d: number, y: number, z: number, mat: THREE.Material) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(0, FLOOR + y, z);
    m.receiveShadow = true;
    // under the ball's water, which shows the room bent and not the boards
    m.renderOrder = -2;
    sill.add(m);
    return m;
  };
  // on past the eye, so that its near edge never shows
  lay(30, 20, 0, 8.2, new THREE.MeshPhysicalMaterial({ color: '#5e4335', map, roughness: 0.6, clearcoat: 0.35, clearcoatRoughness: 0.45, envMapIntensity: 0.9 }));
  // the dark under a heavy thing
  lay(4.2, 4.2, 0.002, 0, new THREE.MeshBasicMaterial({ color: '#000000', map: spot, transparent: true, opacity: 0.95, depthWrite: false })).renderOrder = 1;
}
