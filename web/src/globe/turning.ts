// What turns by itself when another side of the house comes to the front: the globe back from where a hand has left it, and
// the ground on its base.

interface Spring { at: number; to: number; v: number }

/** How briskly, 1/s: it is there in about a second. */
const TURN = 5.5;
const least = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

export function watchTurn(view: number, reduced: boolean) {
  const back: Spring = { at: 0, to: 0, v: 0 };
  const round: Spring = { at: 0, to: 0, v: 0 };
  return {
    /** what the globe is turned beside the hand's own turn, now and in the end, radians */
    globe: () => back.at,
    rest: () => back.to,
    /** what the ground is turned on the globe's base; in the end not at all */
    ground: () => round.at,
    /** The house was built anew, turned by `angle` more than it was: it is still seen as it stood, and comes round from there the
     * shorter way. `hand` is how far a hand has turned the globe. */
    from(hand: number, angle: number): void {
      back.to = back.at - least(hand + back.at - view);
      round.at = least(round.at + angle);
      if (reduced) for (const s of [back, round]) Object.assign(s, { at: s.to, v: 0 });
    },
    /** True while anything turns. The springs do not swing over; a second turn goes on from the speed of the first. */
    step(dt: number): boolean {
      let turns = false;
      for (const s of [back, round]) {
        if (s.at === s.to && s.v === 0) continue;
        turns = true;
        s.v += (-TURN * TURN * (s.at - s.to) - 2 * TURN * s.v) * dt;
        s.at += s.v * dt;
        if (Math.abs(s.at - s.to) + Math.abs(s.v) < 0.002) Object.assign(s, { at: s.to, v: 0 });
      }
      return turns;
    },
  };
}
