// The materials, shapes and small tools that the houses and their yards are made with.
import * as THREE from 'three';
import { paneTexture, type Pane } from './panes.ts';
import type { Keep } from '@khelias/geo/house/parts';
import { picture } from '@khelias/geo/house/picture';
import { seeded } from '@khelias/geo/house/random';
import type { Skin } from './styles.ts';

/** What walls are of: what a link can say, and what only a building made by hand has. */
export type Finish = Skin | 'limestone';

/** What every house shares for as long as the page is open, and `keep` for what goes with this one. */
export type Kit = ReturnType<typeof makeKit> & { keep: Keep };

export function makeKit(spot: THREE.Texture) {
  const solid = (color: string, roughness = 0.9) => new THREE.MeshStandardMaterial({ color, roughness, side: THREE.DoubleSide });
  const light = (color: string, opacity: number) =>
    new THREE.MeshBasicMaterial({ color, map: spot, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
  const finishes = new Map<Finish, THREE.Texture>();
  const paints = new Map<string, THREE.Material>();
  const paint = (color: string) => {
    const made = paints.get(color) ?? solid(color, 0.6);
    paints.set(color, made);
    return made;
  };
  const panes = new Map<Pane, THREE.Material>();
  return {
    pane(kind: Pane): THREE.Material {
      const made = panes.get(kind) ?? new THREE.MeshBasicMaterial({ map: paneTexture(kind), toneMapped: false });
      panes.set(kind, made);
      return made;
    },
    paint,
    /** a little darker than the colour, or paler where that is dark already */
    shade(color: string): THREE.Material {
      const c = new THREE.Color(color);
      return paint(`#${c.multiplyScalar(c.r + c.g + c.b < 0.12 ? 2.6 : 0.55).getHexString()}`);
    },
    finish(kind: Finish): THREE.Texture {
      const texture = finishes.get(kind) ?? finishTexture(kind);
      finishes.set(kind, texture);
      return texture;
    },
    snow: solid('#eef4ff', 0.8),
    edge: solid('#4a4450'),
    boards: solid('#b08a66'),
    steep: solid('#6e3f38'),
    lit: new THREE.MeshBasicMaterial({ color: '#ffb84f', toneMapped: false }),
    dark: solid('#2a3550', 0.25),
    glow: light('#ffb04a', 0.3),
    pool: light('#ff8a1f', 0.55),
    bulb: new THREE.MeshBasicMaterial({ color: '#ffe2a6', toneMapped: false }),
    ice: new THREE.MeshStandardMaterial({ color: '#d9ebff', roughness: 0.15, transparent: true, opacity: 0.85 }),
    brick: solid('#8f4f3b'),
    white: solid('#d9d4c8'),
    steel: new THREE.MeshStandardMaterial({ color: '#8d949c', roughness: 0.35, metalness: 0.7 }),
    brass: new THREE.MeshStandardMaterial({ color: '#d9a441', roughness: 0.3, metalness: 0.8 }),
    picket: solid('#8d7d70', 0.95),
    iron: solid('#1c1f27', 0.55),
    haze: new THREE.SpriteMaterial({ color: '#ffa550', map: spot, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false }),
    green: solid('#2f5a41'),
    scarf: solid('#b23a2e'),
    path: solid('#a9b7d2', 1),
    /** round what a hand is putting right */
    mark: new THREE.MeshBasicMaterial({ color: '#ffc861', toneMapped: false }),
    box: new THREE.BoxGeometry(1, 1, 1),
    square: new THREE.PlaneGeometry(1, 1),
    ball: new THREE.SphereGeometry(1, 16, 12),
    // a string of lights is hundreds of these, a pixel or two each
    bead: new THREE.SphereGeometry(1, 6, 4),
    cone: new THREE.ConeGeometry(1, 1, 6, 1),
  };
}

/** A pale drawing of boards, logs, bricks or plaster, to be multiplied by the wall's colour. */
function finishTexture(finish: Finish): THREE.CanvasTexture {
  const random = seeded(finish);
  const t = picture(512, 256, (ctx) => {
    ctx.fillStyle = '#f4f4f4';
    ctx.fillRect(0, 0, 512, 256);
    if (finish === 'wood') {
      const board = 256 / 7;
      for (let i = 0; i < 7; i++) {
        const y = i * board;
        const g = ctx.createLinearGradient(0, y, 0, y + board);
        g.addColorStop(0, '#8d8d8d');
        g.addColorStop(0.13, '#ffffff');
        g.addColorStop(1, '#d2d2d2');
        ctx.fillStyle = g;
        ctx.fillRect(0, y, 512, board);
        ctx.fillStyle = 'rgba(70,70,70,0.55)';
        ctx.fillRect(Math.floor(random() * 500), y, 2, board);
      }
    } else if (finish === 'upright') {
      // wide boards with a narrow one over each gap
      for (let i = 0; i < 16; i++) {
        const v = Math.round(222 + random() * 26);
        ctx.fillStyle = `rgb(${String(v)},${String(v)},${String(v)})`;
        ctx.fillRect(i * 32, 0, 32, 256);
        ctx.fillStyle = 'rgba(60,60,60,0.6)';
        ctx.fillRect(i * 32 + 10, 0, 2, 256);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(i * 32, 0, 10, 256);
        ctx.fillStyle = 'rgba(60,60,60,0.35)';
        ctx.fillRect(i * 32, 0, 1, 256);
      }
    } else if (finish === 'log') {
      const log = 256 / 5;
      for (let i = 0; i < 5; i++) {
        const y = i * log;
        const g = ctx.createLinearGradient(0, y, 0, y + log);
        for (const [at, c] of [[0, '#5d5d5d'], [0.1, '#b9b9b9'], [0.4, '#ffffff'], [0.75, '#cfcfcf'], [1, '#5a5a5a']] as const) g.addColorStop(at, c);
        ctx.fillStyle = g;
        ctx.fillRect(0, y, 512, log);
        for (let k = 0; k < 9; k++) {
          ctx.fillStyle = `rgba(60,60,60,${String(0.08 + random() * 0.12)})`;
          ctx.fillRect(random() * 512, y + 6 + random() * (log - 14), 40 + random() * 120, 1.5);
        }
      }
    } else if (finish === 'brick') {
      const [w, h] = [64, 256 / 12];
      ctx.fillStyle = '#c9c4be';
      ctx.fillRect(0, 0, 512, 256);
      for (let row = 0; row < 12; row++) {
        for (let col = -1; col < 8; col++) {
          const v = Math.round(190 + random() * 65);
          ctx.fillStyle = `rgb(${String(v)},${String(v)},${String(v)})`;
          ctx.fillRect(col * w + (row % 2) * (w / 2) + 2, row * h + 2, w - 4, h - 4);
        }
      }
    } else if (finish === 'limestone') {
      // flat stones of any length in courses, larger than the real ones: those would be one grey in the glass
      ctx.fillStyle = '#a9a49c';
      ctx.fillRect(0, 0, 512, 256);
      for (let y = 0; y < 256; y += 256 / 10) {
        const from = -random() * 40;
        for (let x = from; x < 512;) {
          const [long, v] = [26 + random() * 58, 196 + random() * 59];
          ctx.fillStyle = `rgb(${String(Math.round(v))},${String(Math.round(v * 0.98))},${String(Math.round(v * (0.9 + random() * 0.1)))})`;
          ctx.fillRect(x + 1.5, y + 1.5, long - 3, 256 / 10 - 3);
          x += long;
        }
      }
    } else {
      for (let i = 0; i < 260; i++) {
        const v = Math.round(random() * 60);
        ctx.fillStyle = `rgba(${String(v)},${String(v)},${String(v)},0.035)`;
        const r = finish === 'stone' ? 40 : 18;
        ctx.fillRect(random() * 512, random() * 256, 6 + random() * r, 4 + random() * r);
      }
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
