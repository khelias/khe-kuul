import { describe, expect, it } from 'vitest';
import { kinds, paints, places } from '../web/content/copy/lumekuul.ts';
import { MOST, MOST_DOORS, MOST_HOMES, MOST_LIT, MOST_OPEN, MOST_PANES, fromLink, toLink, type Kept } from '../web/src/globe/link.ts';
import { pack } from '../web/src/globe/words.ts';
import { DOORS, FRAMES, PAINTS, WALLS } from '../web/src/globe/styles.ts';
import { NO_FACTS } from '@khelias/geo/house/register';
import { NO_CHANGES, WINDOWS } from '@khelias/geo/house/shape';

const COLOURS = ['#a8483a', '#efe9dc'];
const facts = { ...NO_FACTS, year: 1975, floors: 2, finish: 'brick', townHeat: true } as const;
/** Nothing put right, with the frames that every house had before they could be chosen. */
const CREAM = { ...NO_CHANGES, style: { ...NO_CHANGES.style, frame: 0 } };
const kept: Kept = { code: '', x: 500250, y: 6500250, color: '#efe9dc', facts, changes: CREAM };
const wall = { x: -6, y: 1.6, z: 2.5, nx: -1, nz: 0 };
const there = (k: Kept) => fromLink(toLink(k, COLOURS), COLOURS);

describe('a link to a globe', () => {
  it('is short, and only letters and digits', () => {
    expect(toLink(kept, COLOURS)).toMatch(/^#[0-9A-Za-z]{11,12}$/);
    const changes = { ...NO_CHANGES, door: { x: 1.2, y: 0, z: 4, nx: 0, nz: 1 } };
    expect(toLink({ ...kept, changes }, COLOURS).length).toBeLessThan(31);
  });

  it('gives back the house, its colour and what was put right', () => {
    const changes = { ...NO_CHANGES, door: { x: 1.2, y: 0, z: 4, nx: 0, nz: 1 }, gone: [wall], added: [{ ...wall, z: -2.5 }, { ...wall, z: 0 }] };
    const back = there({ ...kept, changes });
    expect(back).toMatchObject({ code: '', x: 500250, y: 6500250, color: '#efe9dc', facts });
    const flat = (s: typeof wall | null | undefined) => s && [s.x, s.y, s.z, s.nx, s.nz].map((v) => Math.round(v * 100) / 100 || 0);
    expect(flat(back?.changes.door)).toEqual([1.2, 0, 4, 0, 1]);
    expect(back?.changes.gone.map(flat)).toEqual([[-6, 1.6, 2.5, -1, 0]]);
    expect(back?.changes.added.map(flat)).toEqual([[-6, 1.6, -2.5, -1, 0], [-6, 1.6, 0, -1, 0]]);
  });

  it('keeps the kinds that were chosen, and tells them from those that were not', () => {
    const style = { wall: 4, panes: null, door: 0, paint: 5, frame: 1 };
    expect(there({ ...kept, changes: { ...NO_CHANGES, style } })?.changes).toEqual({ ...NO_CHANGES, style });
  });

  it('has pale frames when it says nothing of them, or something that is not a colour', () => {
    const dark = toLink({ ...kept, changes: { ...NO_CHANGES, style: { ...NO_CHANGES.style, frame: 1 } } }, COLOURS);
    expect(fromLink(dark, COLOURS)).toEqual({ ...kept, changes: { ...NO_CHANGES, style: { ...NO_CHANGES.style, frame: 1 } } });
    const [house = ''] = dark.slice(1).split('-');
    for (const one of [`#${house}`, dark.slice(0, -1), `#${house}-${pack(house, [[4, 'x']])}`]) expect(fromLink(one, COLOURS), one).toEqual(kept);
    expect(toLink(kept, COLOURS)).toBe(`#${house}`);
  });

  it('takes a house older or taller than it has room for as the oldest or the tallest', () => {
    expect(there({ ...kept, facts: { ...facts, year: 1238, floors: 60 } })?.facts).toMatchObject({ year: 1700, floors: 31 });
  });

  it('has the register number of a house that its middle does not find', () => {
    expect(there({ ...kept, code: '199900001' })).toMatchObject({ code: '199900001', x: 500250 });
  });

  it('holds as many windows as may be put right', () => {
    const many = Array.from({ length: MOST }, (_, i) => ({ ...wall, z: i / 10 }));
    const back = there({ ...kept, changes: { ...NO_CHANGES, gone: many, added: many } });
    expect([back?.changes.gone.length, back?.changes.added.length]).toEqual([MOST, MOST]);
  });

  it('keeps which parts are open, that all were closed by hand, and that nobody has said', () => {
    const open = Array.from({ length: MOST_OPEN }, (_, i) => ({ x: 5 + i * 1.5, z: -1.2 }));
    const door = { x: 1.2, y: 0, z: 4, nx: 0, nz: 1 };
    for (const said of [open, open.slice(0, 1), [], null]) {
      const back = there({ ...kept, changes: { ...NO_CHANGES, door, gone: [wall], open: said } })?.changes;
      expect(back?.open?.map(({ x, z }) => [x, z])).toEqual(said?.map(({ x, z }) => [x, z]));
      expect(back?.gone).toHaveLength(1);
    }
    expect(there({ ...kept, changes: { ...NO_CHANGES, open: [] } })?.changes).toEqual({ ...CREAM, open: [] });
    expect(toLink({ ...kept, changes: { ...NO_CHANGES, open: null } }, COLOURS)).toBe(toLink(kept, COLOURS));
  });

  it('keeps doors beside the front door, and windows of their own kind, and is as it was without them', () => {
    const doors = Array.from({ length: MOST_DOORS }, (_, i) => ({ x: 5.9, y: 0, z: i * 1.5 - 2, nx: 1, nz: 0, kind: 4 - i, paint: i * 2 }));
    const panes = Array.from({ length: MOST_PANES }, (_, i) => ({ ...wall, y: 1.6 + i, kind: i % WINDOWS.length }));
    const back = there({ ...kept, changes: { ...NO_CHANGES, door: { x: 1.2, y: 0, z: 4, nx: 0, nz: 1 }, doors, panes } })?.changes;
    const flat = <T extends typeof wall>(all: readonly T[] | undefined) => all?.map((s) => ({ ...s, nx: Math.round(s.nx), nz: Math.round(s.nz) || 0 }));
    expect(flat(back?.doors)).toEqual(doors);
    expect(flat(back?.panes)).toEqual(panes);
    // a wall's very edge, and the largest number of each
    const far = { x: 409.5, y: 0, z: -409.6, nx: Math.sin((359 * Math.PI) / 180), nz: Math.cos((359 * Math.PI) / 180), kind: 15, paint: 15 };
    expect(there({ ...kept, changes: { ...NO_CHANGES, doors: [far] } })?.changes.doors[0]).toMatchObject({ x: 409.5, z: -409.6, kind: 15, paint: 15 });
    expect(there({ ...kept, changes: { ...NO_CHANGES, panes: [{ ...far, y: 204.7 }] } })?.changes.panes[0]).toMatchObject({ y: 204.7, kind: 15 });
    expect(toLink({ ...kept, changes: { ...NO_CHANGES, doors: [], panes: [] } }, COLOURS)).toBe(toLink(kept, COLOURS));
  });

  it('opens the house without doors or windows that are not whole', () => {
    const house = toLink(kept, COLOURS).slice(1);
    for (const field of [10, 11]) {
      for (const text of ['1', '0000000', 'zzzzzzzz', 'zzzzzzzzz', '<b>12345']) {
        const back = fromLink(`#${house}-${pack(house, [[field, text], [2, 'Mari']])}`, COLOURS);
        expect(back, text).toEqual({ ...kept, words: { from: 'Mari' } });
      }
    }
  });

  it('is read when everything in it is as long as it may be', () => {
    const many = Array.from({ length: MOST }, () => wall);
    const long = toLink({
      ...kept, code: '199900001', trees: true, front: 359, homes: MOST_HOMES, rowLeft: true, hand: 'z'.repeat(12), lit: Array.from({ length: MOST_LIT }, () => wall), yard: { men: 4, dog: true, cat: true, car: true, sledge: true },
      changes: { ...NO_CHANGES, door: wall, gone: many, added: many, open: Array.from({ length: MOST_OPEN }, () => wall), doors: Array.from({ length: MOST_DOORS }, () => ({ ...wall, kind: 1, paint: 1 })), panes: Array.from({ length: MOST_PANES }, () => ({ ...wall, kind: 1 })) },
      words: { address: '🎆'.repeat(80), from: '🎆'.repeat(30), words: '🎆'.repeat(80), sign: '🎆'.repeat(80) },
    }, COLOURS);
    const back = fromLink(long, COLOURS);
    expect([back?.words?.words, back?.words?.sign, back?.changes.doors.length, back?.changes.panes.length, back?.front, back?.homes, back?.lit?.length]).toEqual(['🎆'.repeat(80), '🎆'.repeat(80), MOST_DOORS, MOST_PANES, 359, MOST_HOMES, MOST_LIT]);
  });

  it('keeps the name of a building made by hand, also one that this page does not have', () => {
    for (const hand of ['mamma', 'later']) expect(there({ ...kept, hand })).toEqual({ ...kept, hand });
    expect(fromLink(toLink({ ...kept, hand: '<b>' }, COLOURS), COLOURS)).toEqual(kept);
  });

  it('keeps the homes of a row house and what is lit, and has none when it says nothing or nonsense of them', () => {
    for (const homes of [2, 11, MOST_HOMES]) expect(there({ ...kept, homes })?.homes).toEqual(homes);
    expect(there({ ...kept, homes: 4, rowLeft: true })).toEqual({ ...there(kept), homes: 4, rowLeft: true });
    expect(there({ ...kept, rowLeft: true })).toEqual(there(kept));
    expect(there({ ...kept, lit: 'home' })?.lit).toBe('home');
    expect(there({ ...kept, lit: [wall, { ...wall, y: 4.2 }] })?.lit).toEqual(there({ ...kept, changes: { ...NO_CHANGES, added: [wall, { ...wall, y: 4.2 }] } })?.changes.added);
    expect(there({ ...kept, lit: [] })).toEqual(there(kept));
    const [house = ''] = toLink(kept, COLOURS).slice(1).split('-');
    // no home, one home, too many, not a digit
    for (const text of ['0', '1', 'L', '.', '🎆', '1l', '4m']) expect(fromLink(`#${house}-${pack(house, [[13, text]])}`, COLOURS), text).toEqual(there(kept));
    for (const text of ['K', 'kk', '1234567', 'zzzzzzzz', '1234567-']) expect(fromLink(`#${house}-${pack(house, [[14, text]])}`, COLOURS), text).toEqual(there(kept));
  });

  it('keeps the bearing of the side in front, and has none when it says nothing or nonsense of it', () => {
    for (const [front, back] of [[0, 0], [89.6, 90], [359.7, 0], [-90, 270]] as const) expect(there({ ...kept, front })?.front).toBe(back);
    expect(there(kept)).not.toHaveProperty('front');
    const [house = ''] = toLink(kept, COLOURS).slice(1).split('-');
    for (const text of ['360', 'x', '-1', '1.5']) expect(fromLink(`#${house}-${pack(house, [[12, text]])}`, COLOURS), text).toEqual(there(kept));
  });

  it('says so when the register was silent as the house was drawn', () => {
    expect(there({ ...kept, facts: NO_FACTS })?.facts).toEqual(NO_FACTS);
    expect(there({ ...kept, facts: null })?.facts).toBeNull();
  });

  it('is nothing when a letter of it is wrong or missing, or it is not ours', () => {
    const good = toLink(kept, COLOURS);
    const letters = [...'0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'];
    for (let i = 1; i < good.length; i++) {
      const wrong = letters.filter((c) => c !== good[i]).map((c) => good.slice(0, i) + c + good.slice(i + 1));
      expect(wrong.filter((one) => fromLink(one, COLOURS)), `character ${String(i)}`).toEqual([]);
      const [a, b] = [good[i] ?? '', good[i + 1] ?? ''];
      if (b && a !== b) expect(fromLink(good.slice(0, i) + b + a + good.slice(i + 2), COLOURS)).toBeNull();
    }
    for (const one of [good.slice(0, -1), `${good}1`, '', '#', '#katki', '#<b>', '#%E0%A4%A', `#${'z'.repeat(901)}`]) expect(fromLink(one, COLOURS), one).toBeNull();
    // a colour that is not among ours
    expect(fromLink(good, ['#a8483a'])).toBeNull();
  });

  it('is read whatever was put after it, and not when a sign in the middle has damaged it', () => {
    const [bare, full] = [toLink(kept, COLOURS), toLink({ ...kept, words: { from: 'Mari' } }, COLOURS)];
    for (const added of ['?fbclid=IwAR0_x-y', '&fbclid=Iw&utm_source=a', '.', ')', '/', '%20', '\u200b', '!”']) {
      expect(fromLink(bare + added, COLOURS), added).toEqual(fromLink(bare, COLOURS));
      expect(fromLink(full + added, COLOURS)?.words, added).toEqual({ from: 'Mari' });
    }
    for (const sign of ['##', '#%23', '%23']) expect(fromLink(sign + bare.slice(1), COLOURS), sign).toEqual(fromLink(bare, COLOURS));
    for (let i = 2; i < bare.length; i++) for (const sign of ['.', '&', '?', '%20']) expect(fromLink(bare.slice(0, i) + sign + bare.slice(i), COLOURS), `${sign} ${String(i)}`).toBeNull();
    // the house stands also when its words are damaged
    expect(fromLink(`${full.slice(0, -4)}.${full.slice(-4)}`, COLOURS)).toEqual(fromLink(bare, COLOURS));
  });

  it('means the same colour for good: a new one goes to the end', () => {
    expect(paints).toEqual(['#ecc27a', '#a8483a', '#efe9dc', '#8fae94', '#9aa8b8', '#7d5f48', '#d8a090', '#c4705c', '#bcc8d6', '#6b7887', '#40474f', '#d4cdb8', '#d9c8a4', '#96605a', '#a3b0a4']);
  });

  it('means the same kinds for good, and each has a name', () => {
    expect(WALLS).toEqual(['wood', 'upright', 'log', 'plaster', 'brick', 'stone']);
    expect(DOORS).toEqual(['panel', 'plank', 'glazed', 'modern', 'double']);
    expect(WINDOWS.map((w) => w.width)).toEqual([0.98, 1.05, 1.8, 1.4, 0.85, 2.6, 3.2]);
    expect([kinds.walls.length, kinds.doors.length, kinds.windows.length, kinds.paints.length, kinds.frames.length]).toEqual([WALLS.length, DOORS.length, WINDOWS.length, PAINTS.length, FRAMES.length]);
    expect(FRAMES).toEqual(['#f4efe4', '#383e42', '#8d9296', '#5f412c', '#3c5a45', '#8e3328', '#1f2124']);
    for (const p of places) expect(paints).toContain(p.color);
  });
});
