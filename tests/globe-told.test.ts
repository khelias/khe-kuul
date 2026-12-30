import { describe, expect, it } from 'vitest';
import { drawBare } from '../web/src/globe/bare.ts';
import { savesNothing } from '../web/src/globe/apps.ts';
import { evenLines, linesOf, placeGlass, writeLetter } from '../web/src/globe/letter.ts';
import { sideOf } from '../web/src/globe/place.ts';
import { readRecord } from '@khelias/geo/house/register';
import { house, record, withLowRoof } from '@khelias/geo/house/fixture';

describe('the state\'s bare shape', () => {
  const [w, h] = [260, 140];
  const colours = (b = house()) => {
    const px = drawBare(b, sideOf(b), w, h);
    const seen = { clear: 0, line: 0, wall: 0, roof: 0 };
    for (let i = 0; i < px.length; i += 4) {
      const [r = 0, , bl = 0, a = 0] = px.slice(i, i + 4);
      if (a === 0) seen.clear++;
      else if (r > bl) seen.line++;
      // the roof is lighter than any wall
      else if (r > 76) seen.roof++;
      else seen.wall++;
    }
    return { px, seen };
  };
  it('has walls, a roof and lines, and nothing at the picture\'s edge', () => {
    const { px, seen } = colours();
    for (const n of Object.values(seen)) expect(n).toBeGreaterThan(200);
    for (let x = 0; x < w; x++) expect([px[x * 4 + 3], px[((h - 1) * w + x) * 4 + 3]]).toEqual([0, 0]);
  });
  it('fills the picture\'s width or height whatever the house', () => {
    for (const b of [house(), withLowRoof()]) {
      const { px } = colours(b);
      const [xs, ys] = [new Set<number>(), new Set<number>()];
      for (let i = 0; i < w * h; i++) if (px[i * 4 + 3]) { xs.add(i % w); ys.add(Math.floor(i / w)); }
      expect(Math.max(xs.size / w, ys.size / h)).toBeGreaterThan(0.9);
    }
  });
});

describe('the register\'s own words', () => {
  it('are given as they are, more than one of a kind together', () => {
    expect(readRecord(record)).toEqual({ year: 1938, floors: 2, walls: 'puit (vooder)', roof: 'plekk, eterniit', base: 96.4 });
  });
  it('know a house older than the globe has a look for', () => {
    expect(readRecord({ ehitis: { ehitiseAndmed: { esmaneKasutus: '1780' } } }).year).toBe(1780);
  });
  it('are null where it says nothing or is silent', () => {
    const nothing = { year: null, floors: null, walls: null, roof: null, base: null };
    expect(readRecord(null)).toEqual(nothing);
    expect(readRecord({ ehitis: {} })).toEqual(nothing);
  });
});

describe('a sender\'s words on the picture', () => {
  const measure = (s: string) => s.length;
  it('go into lines that fit, a longer word broken between its letters', () => {
    expect(linesOf('üks kaks kolm', 8, measure)).toEqual(['üks kaks', 'kolm']);
    expect(linesOf('ja pikemsõnakuimahub siis', 8, measure)).toEqual(['ja', 'pikemsõn', 'akuimahu', 'b siis']);
    expect(linesOf('👩‍👧👩‍👧👩‍👧', 10, measure)).toEqual(['👩‍👧👩‍👧', '👩‍👧']);
    expect(linesOf('', 8, measure)).toEqual([]);
  });
  it('leave no short word alone at the end', () => {
    expect(evenLines('Arva ära, kelle maja see on!', 24, measure)).toEqual(['Arva ära, kelle', 'maja see on!']);
  });
  it('stand below the clock, over the glass and inside the picture on every screen', () => {
    const said = { words: 'TERE! '.repeat(14).trim().slice(0, 80), from: 'Vanaema ja vanaisa' };
    for (const [w, h] of [[390, 844], [375, 667], [320, 568], [768, 1024], [1024, 1366], [834, 1194], [1440, 900], [1024, 768]] as const) {
      const spots: { x: number; y: number; wide: number; size: number }[] = [];
      const ctx = {
        font: '', size: () => Number(/([\d.]+)px/.exec(ctx.font)?.[1]),
        measureText: (s: string) => ({ width: s.length * ctx.size() * 0.62 }),
        fillText: (s: string, x: number, y: number) => { spots.push({ x, y, wide: s.length * ctx.size() * 0.62, size: ctx.size() }); },
      };
      const glass = placeGlass(w, h, said);
      writeLetter(ctx as unknown as CanvasRenderingContext2D, w, h, glass, said);
      expect(spots.length, String(w)).toBeGreaterThan(1);
      const [top, foot] = [Math.min(...spots.map((s) => s.y)), Math.max(...spots.map((s) => s.y + s.size))];
      expect(top / h, String(w)).toBeGreaterThan(h > w ? 0.165 : 0.1);
      if (h > w) expect(foot, String(w)).toBeLessThan(glass.y - glass.side / 2);
      else for (const s of spots) expect(s.x + s.wide, String(w)).toBeLessThan(glass.x - glass.side / 2);
      expect(spots[0]?.size, String(w)).toBeGreaterThan(Math.min(w, h) * 0.02);
    }
  });
});

describe('a browser that loses a download', () => {
  it('is told by its name', () => {
    for (const lost of ['Mozilla/5.0 (iPhone) Mobile/15E148 [FBAN/MessengerForiOS;FBAV/540.0]', 'Mozilla/5.0 (Linux; Android 16; wv) AppleWebKit/537.36 Chrome/143.0 Mobile', 'Mozilla/5.0 (iPhone) Mobile Barcelona 350.0', 'Mozilla/5.0 (iPhone) MicroMessenger/8.0', 'Mozilla/5.0 (iPhone) Safari Line/15.1']) expect(savesNothing(lost), lost).toBe(true);
    for (const whole of ['Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 Chrome/143.0 Mobile Safari/537.36', 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_2 like Mac OS X) Version/26.2 Mobile/15E148 Safari/604.1']) expect(savesNothing(whole), whole).toBe(false);
  });
});
