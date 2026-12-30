// The phone in a hand: how it moves, and when that is a shake.

export interface Push {
  /** metres a second squared, to the right and up on the screen as it is held */
  x: number;
  y: number;
}

/** From this push on the hand shakes the phone; walking with it gives less. */
const SHAKE = 5;

/** Under this a phone is only held in a hand, which is never quite still. */
const STILL = 0.5;

/** How hard a push shakes, 0 to 1; null when the phone only moves about in a hand. */
export function shakeOf({ x, y }: Push): number | null {
  const push = Math.hypot(x, y);
  return push < SHAKE ? null : Math.min(1, (push - 2) / 16);
}

/** A push along the phone's own sides as it is on a screen turned by `degrees`. */
export function onScreen({ x, y }: Push, degrees: number): Push {
  const a = (degrees * Math.PI) / 180;
  return { x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a) };
}

/** An iPhone, the only one that has to be asked, gives every push the other way round. */
const request = () => (DeviceMotionEvent as unknown as { requestPermission?: () => Promise<string> }).requestPermission;

type Reading = Pick<DeviceMotionEventAcceleration, 'x' | 'y'>;

/** Takes the weight out of what a phone reads that cannot do so itself. */
export function withoutWeight(): (r: Reading) => Push {
  let weight: Push | null = null;
  return ({ x, y }) => {
    const now = { x: x ?? 0, y: y ?? 0 };
    weight ??= now;
    weight = { x: weight.x * 0.85 + now.x * 0.15, y: weight.y * 0.85 + now.y * 0.15 };
    return { x: now.x - weight.x, y: now.y - weight.y };
  };
}

/** Which way the screen is turned; an iPhone before iOS 16.4 has only the old name for it. */
const turned = () => (screen.orientation as ScreenOrientation | undefined)?.angle ?? (window as { orientation?: number }).orientation ?? 0;

/** Facebook, Messenger and Instagram take a shaken phone for a wish to report a fault and lay a form of their own over the page
 * that they show: in them nobody is told to shake the phone. */
export const shakenByApp = (agent: string): boolean => /\bFB(AN|AV|_IAB)\b|\bInstagram\b/.test(agent);

/** `first` is called once, when the phone turns out to move. */
export function watchPhone(moved: (push: Push, dt: number) => void, shaken: (strength: number, push: Push) => void, first: () => void) {
  const weigh = withoutWeight();
  let felt = false;
  let last = 0;
  let lastShake = 0;
  let asked = false;
  const read = (e: DeviceMotionEvent) => {
    const own = e.acceleration;
    const raw = e.accelerationIncludingGravity;
    const push = own && own.x !== null && own.y !== null ? { x: own.x, y: own.y } : raw && raw.x !== null && raw.y !== null ? weigh(raw) : null;
    if (!push) return;
    if (!felt) first();
    felt = true;
    const way = request() ? -1 : 1;
    const seen = onScreen({ x: push.x * way, y: push.y * way }, turned());
    if (Math.hypot(seen.x, seen.y) > STILL) moved(seen, Math.min(0.05, Math.max(0.005, (e.timeStamp - last) / 1000)));
    last = e.timeStamp;
    const strength = shakeOf(seen);
    if (strength === null || e.timeStamp - lastShake < 110) return;
    lastShake = e.timeStamp;
    shaken(strength, seen);
  };
  window.addEventListener('devicemotion', read);
  return {
    /** An iPhone lets a page feel its movement only when asked during a tap. Comes back when the person has answered. */
    async ask() {
      if (asked || typeof DeviceMotionEvent === 'undefined') return;
      const permission = request();
      if (!permission) return;
      asked = true;
      await permission.call(DeviceMotionEvent).then(
        (answer) => {
          if (answer !== 'granted') return;
          // a listener from before the answer may stay deaf
          window.removeEventListener('devicemotion', read);
          window.addEventListener('devicemotion', read);
        },
        // not taken for a tap: the next one asks again
        () => { asked = false; },
      );
    },
  };
}
