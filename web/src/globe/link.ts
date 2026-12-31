// A globe as the part of a link after `#`, which a browser keeps to itself: where the house is, its colour and what was
// put right by hand, packed into a few letters and digits. After a dash comes what goes with it in words, and
// what was thought of after the packed part had its form: the frames' colour, real trees, the yard, more doors than one,
// windows of their own kind, the side in front, the homes of a row house, what is lit (words.ts). What comes in a link is anybody's text, so all of it is checked.
import { NO_FACTS, type HouseFacts } from '@khelias/geo/house/register';
import { NO_CHANGES, type Changes, type OnWall } from '@khelias/geo/house/shape';
import { readYard, spellYard, USUAL_YARD, type Yard } from './company.ts';
import { DIGITS, fromDigits, toDigits } from './digits.ts';
import { fromTail, toTail, type Words } from './words.ts';

export interface Kept {
  /** the building's number in the register, for one that the state's map does not have; else empty: its middle finds it */
  code: string;
  /** its middle, L-EST97 east and north, whole metres */
  x: number;
  y: number;
  color: string;
  /** What it was drawn by, all but the roof's cover, which the globe does not show: a register that is silent when the
   * link is opened would give another house. Null when the link does not say. */
  facts: HouseFacts | null;
  changes: Changes;
  /** its trees are the ones that really stand there */
  trees?: boolean;
  /** who and what is in its yard, where somebody has said */
  yard?: Yard;
  /** The compass bearing of the side that is in front, whole degrees: the axes of the shape may change with the next survey.
   * Without it the house stands as it did before links had one. */
  front?: number;
  /** how many homes stand side by side; one's own is the one with the front door, so that it follows that door to another side */
  homes?: number;
  /** where one's own door is in the gable: the homes' other doors are on the side to its left, not on the one to its right */
  rowLeft?: true;
  /** The name of a building made by hand in our store (handmade/index.ts). It is kept also when there is none of that name, and the
   * building of the packed part stands there then. */
  hand?: string;
  /** what is lit where not everything is: one's own home, or these windows */
  lit?: 'home' | OnWall[];
  words?: Words;
}

/** Windows taken away, and windows added, that one link holds. */
export const MOST = 40;
/** Parts without walls that one link holds. */
export const MOST_OPEN = 3;
/** Doors beside the front door, and windows of their own kind, that one link holds: LONGEST in words.ts has room for no more. */
export const MOST_DOORS = 3;
export const MOST_PANES = 20;
/** Homes in a row, and windows lit one by one, that one link holds. */
export const MOST_HOMES = 20;
export const MOST_LIT = 8;

/** The state's map, L-EST97: from here, this many metres on. */
const EAST = { from: 360_000, wide: 385_000 };
const NORTH = { from: 6_370_000, wide: 270_000 };
/** Decimetres from a house's middle to its furthest wall, and up. */
const FAR = 4096;
const HIGH = 2048;
/** Room for more colours, and for more kinds of walls, windows and doors, without a change to old links. */
const COLOURS = 32;
const KINDS = 16;
const STYLE = ['wall', 'panes', 'door', 'paint'] as const;
/** An older house looks no different, and a taller one neither. */
const YEARS = { from: 1699, wide: 401 };
const FLOORS = 32;
/** Their order stays, a new one goes to the end. */
const FINISHES = ['wood', 'plaster', 'brick', 'stone'] as const;
const FINISH_ROOM = 8;
/** Every link is a multiple of this prime. It is larger than the base, so one wrong character, or two that changed
 * places, never make another multiple: a mistyped link is not some other house. */
const CHECK = 97n;

/** The parts of a link in the order they are read, each a whole number from 0 up to its size. */
interface Part { value: number; size: number }

const within = (value: number, size: number) => Math.min(size - 1, Math.max(0, Math.round(value) || 0));
const part = (value: number, size: number): Part => ({ value: within(value, size), size });
const spell = (s: OnWall): Part[] => [
  part(s.x * 10 + FAR, 2 * FAR), part(s.z * 10 + FAR, 2 * FAR), part(s.y * 10, HIGH),
  part((Math.round((Math.atan2(s.nx, s.nz) * 180) / Math.PI) + 360) % 360, 360),
];

/** Digits that a door, a window of its own kind and a lit one take in the tail. */
const WIDE = { door: 8, pane: 9, lit: 8 };
/** Spots with something of their own, each in as many digits. */
const spellOwn = (wide: number, each: readonly (readonly Part[])[]): string => each.map((parts) => {
  let n = parts.reduceRight((rest, { value, size }) => rest * size + value, 0);
  let text = '';
  for (; text.length < wide; n = Math.floor(n / DIGITS.length)) text = (DIGITS[n % DIGITS.length] ?? '') + text;
  return text;
}).join('');
/** The numbers of each, as `sizes` has them; none where the text is not made of such. */
function readOwn(text: string, wide: number, sizes: readonly number[]): number[][] {
  if (!/^[0-9A-Za-z]+$/.test(text) || text.length % wide !== 0) return [];
  const all: number[][] = [];
  for (let i = 0; i < text.length; i += wide) {
    let n = [...text.slice(i, i + wide)].reduce((sum, digit) => sum * DIGITS.length + DIGITS.indexOf(digit), 0);
    all.push(sizes.map((size) => {
      const value = n % size;
      n = Math.floor(n / size);
      return value;
    }));
    if (n > 0) return [];
  }
  return all;
}
const spotOf = (x: number, z: number, y: number, turn: number): OnWall => {
  const a = (turn * Math.PI) / 180;
  return { x: (x - FAR) / 10, y: y / 10, z: (z - FAR) / 10, nx: Math.sin(a), nz: Math.cos(a) };
};
// a door stands on the ground, so its height is left out
const spellDoors = (doors: Changes['doors']) => spellOwn(WIDE.door, doors.map((d) => {
  const [x, z, , turn] = spell(d);
  return [x, z, turn, part(d.kind, KINDS), part(d.paint, KINDS)].filter((p) => p !== undefined);
}));
const readDoors = (text: string): Changes['doors'] => readOwn(text, WIDE.door, [2 * FAR, 2 * FAR, 360, KINDS, KINDS])
  .map(([x = 0, z = 0, turn = 0, kind = 0, paint = 0]) => ({ ...spotOf(x, z, 0, turn), kind, paint }));
const spellPanes = (panes: Changes['panes']) => spellOwn(WIDE.pane, panes.map((w) => [...spell(w), part(w.kind, KINDS)]));
const readPanes = (text: string): Changes['panes'] => readOwn(text, WIDE.pane, [2 * FAR, 2 * FAR, HIGH, 360, KINDS])
  .map(([x = 0, z = 0, y = 0, turn = 0, kind = 0]) => ({ ...spotOf(x, z, y, turn), kind }));

/** The number, and an `l` after it where they stand to the left. */
function readHomes(text: string): Pick<Kept, 'homes' | 'rowLeft'> {
  const count = /^[0-9A-Za-z]l?$/.test(text) ? DIGITS.indexOf(text.charAt(0)) : -1;
  return count >= 2 && count <= MOST_HOMES ? { homes: count, ...(text.length > 1 && { rowLeft: true }) } : {};
}
/** One letter is never the spots of windows, which take eight each. */
const OWN_HOME = 'k';
const spellLit = (lit: NonNullable<Kept['lit']>) => (lit === 'home' ? OWN_HOME : spellOwn(WIDE.lit, lit.map(spell)));
const readLit = (text: string): Kept['lit'] | null => {
  if (text === OWN_HOME) return 'home';
  const spots = readOwn(text, WIDE.lit, [2 * FAR, 2 * FAR, HIGH, 360]).map(([x = 0, z = 0, y = 0, turn = 0]) => spotOf(x, z, y, turn));
  return spots.length > 0 ? spots : null;
};

/** `colours` keeps its order: a link holds a place in it. */
export function toLink({ code, x, y, color, facts, changes, trees, yard, front, homes, rowLeft, lit, hand, words = {} }: Kept, colours: readonly string[]): string {
  const { door, doors, gone, added, open, panes, style } = changes;
  const numbered = /^\d{9}$/.test(code);
  const chosen = STYLE.map((k) => style[k]);
  const changed = door !== null || gone.length > 0 || added.length > 0 || open !== null || chosen.some((c) => c !== null);
  const parts = [part(colours.indexOf(color), COLOURS), part(x - EAST.from, EAST.wide), part(y - NORTH.from, NORTH.wide), part(Number(numbered), 2), part(Number(facts !== null), 2), part(Number(changed), 2)];
  if (numbered) parts.push(part(Number(code), 1e9));
  if (facts) {
    parts.push(part(facts.year === null ? 0 : Math.max(1, facts.year - YEARS.from), YEARS.wide), part(facts.floors ?? 0, FLOORS));
    parts.push(part(facts.finish ? FINISHES.indexOf(facts.finish) + 1 : 0, FINISH_ROOM), part(Number(facts.thatch), 2), part(Number(facts.townHeat), 2));
  }
  if (changed) {
    parts.push(part(Number(door !== null), 2), part(gone.length, MOST + 1), part(added.length, MOST + 1));
    parts.push(...chosen.map((c) => part((c ?? -1) + 1, KINDS)));
    parts.push(...[...(door ? [door] : []), ...gone, ...added].flatMap(spell));
    // last, and only where it is known: a link from before this ends here
    if (open) parts.push(part(open.length + 1, MOST_OPEN + 2), ...open.flatMap((o) => [part(o.x * 10 + FAR, 2 * FAR), part(o.z * 10 + FAR, 2 * FAR)]));
  }
  let n = parts.reduceRight((rest, { value, size }) => rest * BigInt(size) + BigInt(value), 0n);
  n *= CHECK;
  const text = toDigits(n);
  const own = yard && spellYard(yard);
  const tail = toTail(text, { ...words, ...(own && own !== spellYard(USUAL_YARD) && { yard: own }), ...(style.frame ? { frame: String(style.frame) } : {}), ...(trees && { trees: '1' }), doors: spellDoors(doors), panes: spellPanes(panes), ...(front !== undefined && { front: String(((Math.round(front) % 360) + 360) % 360) }), ...(homes && { homes: `${DIGITS[homes] ?? ''}${rowLeft ? 'l' : ''}` }), ...(lit && { lit: spellLit(lit) }), ...(hand && { hand }) });
  return `#${text}${tail && `-${tail}`}`;
}

/** What stands after a whole link that was passed on, as ?fbclid=… or a full stop: a sign with letters behind it is a damaged link. */
const ADDED = /(?:[?&][a-z_]+=.*|(?:%[0-9a-f]{2}|[^0-9a-z])+)$/i;

/** The part after the # as it was sent. */
export const bare = (hash: string): string => hash.replace(/^(?:#|%23)+/i, '').replace(ADDED, '');

/** Null for a link that is not a whole one of ours. */
export function fromLink(hash: string, colours: readonly string[]): Kept | null {
  // a dash and what follows never keep the house from opening
  // nor does what an app or a sentence has put after the link
  const [text = '', tail = ''] = bare(hash).split('-', 2);
  if (!/^[0-9A-Za-z]{1,900}$/.test(text)) return null;
  let n = fromDigits(text);
  if (n % CHECK !== 0n) return null;
  n /= CHECK;
  const read = (size: number) => {
    const value = Number(n % BigInt(size));
    n /= BigInt(size);
    return value;
  };
  const color = colours[read(COLOURS)];
  const [x, y] = [EAST.from + read(EAST.wide), NORTH.from + read(NORTH.wide)];
  const [numbered, known, changed] = [read(2), read(2), read(2)];
  const code = numbered ? String(read(1e9)).padStart(9, '0') : '';
  let facts: HouseFacts | null = null;
  if (known) {
    const [year, floors, finish] = [read(YEARS.wide), read(FLOORS), read(FINISH_ROOM)];
    facts = {
      ...NO_FACTS, year: year ? YEARS.from + year : null, floors: floors || null, finish: FINISHES[finish - 1] ?? null, thatch: read(2) === 1, townHeat: read(2) === 1,
    };
  }
  let changes = NO_CHANGES;
  if (changed) {
    const [doors, gone, added] = [read(2), read(MOST + 1), read(MOST + 1)];
    const [wall, panes, look, paint] = STYLE.map(() => read(KINDS)).map((v) => (v === 0 ? null : v - 1));
    const style = { wall: wall ?? null, panes: panes ?? null, door: look ?? null, paint: paint ?? null, frame: null };
    const spots = Array.from({ length: doors + gone + added }, () => spotOf(read(2 * FAR), read(2 * FAR), read(HIGH), read(360)));
    const opened = n > 0n ? read(MOST_OPEN + 2) : 0;
    const open = opened ? Array.from({ length: opened - 1 }, () => ({ x: (read(2 * FAR) - FAR) / 10, z: (read(2 * FAR) - FAR) / 10 })) : null;
    changes = { ...NO_CHANGES, door: doors ? (spots[0] ?? null) : null, gone: spots.slice(doors, doors + gone), added: spots.slice(doors + gone), open, style };
  }
  if (color === undefined || n > 0n) return null;
  const { frame = '', trees, yard: own, doors = '', panes = '', front: faces = '', homes: row = '', lit: lights = '', hand = '', ...words } = fromTail(text, tail);
  const yard = own ? readYard(own) : null;
  const front = /^\d{1,3}$/.test(faces) && Number(faces) < 360 ? Number(faces) : null;
  const lit = readLit(lights);
  // the first colour is what every house had before there was a choice
  changes = { ...changes, doors: readDoors(doors), panes: readPanes(panes), style: { ...changes.style, frame: Number(/^\d{1,2}$/.test(frame) && frame) } };
  return { code, x, y, color, facts, changes, ...(trees === '1' && { trees: true }), ...(yard && { yard }), ...(front !== null && { front }), ...readHomes(row), ...(lit && { lit }), ...(/^[a-z0-9]+$/.test(hand) && { hand }), ...(Object.keys(words).length > 0 && { words }) };
}
