import { describe, expect, it } from 'vitest';
import { onScreen, shakenByApp, shakeOf, withoutWeight } from '../web/src/globe/motion.ts';

describe('a phone in the hand', () => {
  it('is shaken only by a hard push, and harder by a harder one', () => {
    expect(shakeOf({ x: 1.5, y: -2 })).toBeNull();
    const [soft, hard] = [shakeOf({ x: 6, y: 0 }) ?? 0, shakeOf({ x: 0, y: -14 }) ?? 0];
    expect(soft).toBeGreaterThan(0);
    expect(hard).toBeGreaterThan(soft);
    expect(shakeOf({ x: 60, y: 60 })).toBe(1);
  });

  it('moves the globe along the screen, however the phone is held', () => {
    const close = (a: { x: number; y: number }, x: number, y: number) => {
      expect(a.x).toBeCloseTo(x);
      expect(a.y).toBeCloseTo(y);
    };
    close(onScreen({ x: 3, y: 1 }, 0), 3, 1);
    // turned to the left: the phone's top is on the screen's left, so what goes to its top goes left
    close(onScreen({ x: 0, y: 2 }, 90), -2, 0);
    close(onScreen({ x: 0, y: 2 }, 270), 2, 0);
    close(onScreen({ x: 3, y: 1 }, 180), -3, -1);
  });

  it('weighs nothing while it is still', () => {
    const push = withoutWeight();
    push({ x: 0, y: -9.8 });
    const still = push({ x: 0, y: -9.8 });
    expect(Math.hypot(still.x, still.y)).toBeCloseTo(0);
    expect(push({ x: 12, y: -9.8 }).x).toBeGreaterThan(8);
  });
});

describe('an app that takes the shake for itself', () => {
  const phone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
  it.each([
    `${phone} Mobile/15E148 [FBAN/MessengerForiOS;FBAV/540.0.0.0;FBDV/iPhone17,1]`,
    `${phone} Mobile/15E148 [FBAN/FBIOS;FBAV/540.0.0.0]`,
    'Mozilla/5.0 (Linux; Android 16; wv) Chrome/143.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/540.0.0.0;]',
    `${phone} Mobile/15E148 Instagram 410.0.0.0 (iPhone17,1; iOS 26_2)`,
  ])('is known by %s', (agent) => { expect(shakenByApp(agent)).toBe(true); });
  it('is not a browser', () => {
    expect(shakenByApp(`${phone} Version/26.2 Mobile/15E148 Safari/604.1`)).toBe(false);
  });
});
