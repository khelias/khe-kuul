import { describe, expect, it } from 'vitest';
import { watchTurn } from '../web/src/globe/turning.ts';

const QUARTER = Math.PI / 2;
const VIEW = -0.42;
/** Runs it to its end; gives back how the ground stood at every frame. */
function run(turning: ReturnType<typeof watchTurn>): number[] {
  const seen: number[] = [];
  while (turning.step(1 / 60)) {
    seen.push(turning.ground());
    if (seen.length > 300) throw new Error('it never stops');
  }
  return seen;
}

describe('a side that comes to the front', () => {
  it('starts as the house stood and is all but there in a second, without swinging over', () => {
    const turning = watchTurn(VIEW, false);
    turning.from(VIEW, QUARTER);
    expect(turning.ground()).toBeCloseTo(QUARTER);
    const seen = run(turning);
    expect(seen[60]).toBeLessThan(0.06);
    expect(seen.every((at, i) => at >= 0 && at <= (seen[i - 1] ?? QUARTER))).toBe(true);
    expect([turning.ground(), turning.globe()]).toEqual([0, 0]);
  });

  it('comes the shorter way, and the globe back from where a hand has left it', () => {
    const turning = watchTurn(VIEW, false);
    // turned once round and a quarter by hand
    const hand = VIEW + 2 * Math.PI + QUARTER;
    turning.from(hand, 3 * QUARTER);
    expect(turning.ground()).toBeCloseTo(-QUARTER);
    expect(turning.rest()).toBeCloseTo(-QUARTER);
    run(turning);
    expect(hand + turning.globe() - 2 * Math.PI).toBeCloseTo(VIEW);
  });

  it('goes on from where it is when another one is chosen meanwhile', () => {
    const turning = watchTurn(VIEW, false);
    turning.from(VIEW, QUARTER);
    for (let i = 0; i < 15; i++) turning.step(1 / 60);
    const at = turning.ground();
    turning.from(VIEW, -QUARTER);
    expect(turning.ground()).toBeCloseTo(at - QUARTER);
    run(turning);
    expect(turning.ground()).toBe(0);
  });

  it('is there at once for who wants less motion', () => {
    const turning = watchTurn(VIEW, true);
    turning.from(VIEW + 1, QUARTER);
    expect(turning.ground()).toBe(0);
    expect(turning.globe()).toBeCloseTo(-1);
    expect(turning.step(1 / 60)).toBe(false);
  });
});
