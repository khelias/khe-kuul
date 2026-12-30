// What is seen in the lit windows: curtains, a paper star, a candle arch, a plant, a cat.
import type * as THREE from 'three';
import { picture } from '@khelias/geo/house/picture';
import { seeded } from '@khelias/geo/house/random';

export const PANES = ['curtains', 'star', 'candles', 'plant', 'cat'] as const;
export type Pane = (typeof PANES)[number];

/** How often each is met; a cat is a find. */
export function paneFor(random: number): Pane {
  return random < 0.5 ? 'curtains' : random < 0.68 ? 'star' : random < 0.84 ? 'candles' : random < 0.95 ? 'plant' : 'cat';
}

export function paneTexture(kind: Pane): THREE.CanvasTexture {
  const [W, H] = [184, 240];
  return picture(W, H, (ctx) => {
    const random = seeded(kind);
    // a lamp somewhere in the room, the ceiling dimmer
    const room = ctx.createRadialGradient(W * 0.55, H * 0.42, 8, W * 0.5, H * 0.5, H * 0.72);
    room.addColorStop(0, '#fff0b8');
    room.addColorStop(0.35, '#ffcb62');
    room.addColorStop(1, '#c8691c');
    ctx.fillStyle = room;
    ctx.fillRect(0, 0, W, H);
    const dark = '#5a2608';
    if (kind === 'star') {
      ctx.fillStyle = '#fff6d8';
      ctx.strokeStyle = '#d9481c';
      ctx.lineWidth = 5;
      ctx.beginPath();
      for (let i = 0; i < 14; i++) {
        const [a, r] = [(i / 14) * Math.PI * 2 - Math.PI / 2, i % 2 === 0 ? 54 : 24];
        ctx.lineTo(W / 2 + r * Math.cos(a), H * 0.4 + r * Math.sin(a));
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = dark;
      ctx.fillRect(W / 2 - 1, 0, 2, H * 0.4 - 54);
    }
    if (kind === 'candles') {
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.moveTo(18, H);
      ctx.lineTo(W / 2, H * 0.62);
      ctx.lineTo(W - 18, H);
      ctx.fill();
      for (let i = 0; i < 7; i++) {
        const k = (i - 3) / 3;
        const [x, y] = [W / 2 + k * 68, H * 0.52 + Math.abs(k) * H * 0.34];
        ctx.fillStyle = dark;
        ctx.fillRect(x - 3, y, 6, 22);
        const flame = ctx.createRadialGradient(x, y - 6, 0, x, y - 6, 20);
        flame.addColorStop(0, '#ffffff');
        flame.addColorStop(0.3, '#fff3c0');
        flame.addColorStop(1, 'rgba(255,220,130,0)');
        ctx.fillStyle = flame;
        ctx.fillRect(x - 20, y - 26, 40, 40);
      }
    }
    if (kind === 'plant') {
      ctx.strokeStyle = '#3c3a12';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      for (let i = 0; i < 11; i++) {
        const a = -Math.PI / 2 + (i - 5) * 0.27;
        const r = 62 + random() * 34;
        ctx.beginPath();
        ctx.moveTo(W / 2, H - 46);
        ctx.quadraticCurveTo(W / 2 + r * 0.5 * Math.cos(a), H - 60 + r * 0.8 * Math.sin(a), W / 2 + r * Math.cos(a), H - 46 + r * Math.sin(a) + 16);
        ctx.stroke();
      }
      ctx.fillStyle = '#8a3414';
      ctx.fillRect(W / 2 - 26, H - 48, 52, 48);
    }
    if (kind === 'cat') {
      ctx.fillStyle = '#26130a';
      ctx.beginPath();
      ctx.ellipse(W * 0.5, H - 38, 38, 58, 0, 0, Math.PI * 2);
      ctx.ellipse(W * 0.5, H - 108, 27, 25, 0, 0, Math.PI * 2);
      ctx.fill();
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(W * 0.5 + s * 26, H - 112);
        ctx.lineTo(W * 0.5 + s * 23, H - 148);
        ctx.lineTo(W * 0.5 + s * 5, H - 128);
        ctx.fill();
      }
      ctx.strokeStyle = '#26130a';
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(W * 0.68, H - 14);
      ctx.quadraticCurveTo(W * 0.98, H - 20, W * 0.88, H - 66);
      ctx.stroke();
    }
    // curtains on both sides and a short one on top, lit from behind
    const tone = kind === 'candles' ? '214,96,64' : kind === 'plant' ? '236,214,170' : '244,226,190';
    for (const s of [0, 1]) {
      const wide = kind === 'curtains' ? 58 : 34;
      for (let i = 0; i < wide; i += 6) {
        const x = s === 0 ? i : W - i - 6;
        ctx.fillStyle = `rgba(${tone},${String(0.55 + 0.35 * Math.abs(Math.sin(i * 0.42)))})`;
        ctx.fillRect(x, 0, 6, H);
      }
    }
    ctx.fillStyle = `rgba(${tone},0.75)`;
    ctx.fillRect(0, 0, W, 24);
    const low = ctx.createLinearGradient(0, 0, 0, H);
    low.addColorStop(0, 'rgba(90,30,0,0.38)');
    low.addColorStop(0.4, 'rgba(90,30,0,0)');
    ctx.fillStyle = low;
    ctx.fillRect(0, 0, W, H);
  });
}
