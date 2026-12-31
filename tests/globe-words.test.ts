import { describe, expect, it } from 'vitest';
import { paints } from '../web/content/copy/lumekuul.ts';
import { fromLink, toLink, type Kept } from '../web/src/globe/link.ts';
import { clean, fromTail, LONGEST, pack, toTail } from '../web/src/globe/words.ts';
import { NO_FACTS } from '@khelias/geo/house/register';
import { NO_CHANGES } from '@khelias/geo/house/shape';

const at: Kept = { code: '', x: 500250, y: 6500250, color: '#a8483a', facts: null, changes: { ...NO_CHANGES, style: { ...NO_CHANGES.style, frame: 0 } } };
const words = { address: 'Männi tee 7', from: 'Mari', words: 'Head uut aastat, vanaema! 🎆' };

describe('links that people have sent', () => {
  // written by the page of 2026-12-30, before there were words: they mean the same for good
  it('still open the same house', () => {
    expect(fromLink('#iCNjw5tR', paints)).toEqual(at);
    expect(fromLink('#1gz2YOgs2WKqBMuAccxIxD', paints)).toEqual({
      ...at, code: '199900001', color: '#c4705c', facts: { ...NO_FACTS, year: 1975, floors: 2, finish: 'brick', townHeat: true },
      changes: { ...NO_CHANGES, style: { wall: 0, panes: 0, door: 0, paint: 4, frame: 0 } },
    });
    expect(fromLink('#2ryY36PkbV5my9GwvIRCXbc5GkeGi9HiH0XWm', paints)).toMatchObject({
      color: '#9aa8b8', facts: { year: 2008, floors: 1, finish: 'wood' }, changes: { door: { x: 6, z: 1 }, doors: [], panes: [], gone: [{ x: -6, y: 1.6 }], added: [], open: [{ x: 8.7, z: 2 }] },
    });
  });
});

describe('the words that go with a globe', () => {
  it('come back as they were, and a globe without them has the link it had', () => {
    const link = toLink({ ...at, words }, paints);
    expect(link).toMatch(/^#iCNjw5tR-[0-9A-Za-z]+$/);
    expect(fromLink(link, paints)).toEqual({ ...at, words });
    expect(toLink({ ...at, words: { from: ' ', words: '' } }, paints)).toBe('#iCNjw5tR');
  });

  it('may have a plate of their own, and the address goes on beside it', () => {
    const own = { ...words, sign: 'Vanaema juures' };
    expect(fromLink(toLink({ ...at, words: own }, paints), paints)).toEqual({ ...at, words: own });
    // an emptied plate leaves the link as it was
    expect(toLink({ ...at, words: { ...words, sign: '' } }, paints)).toBe(toLink({ ...at, words }, paints));
  });

  it('are left out when they are not whole, and the house still opens', () => {
    const link = toLink({ ...at, words }, paints);
    for (const broken of [link.slice(0, -1), `${link}x`, link.slice(0, 12), '#iCNjw5tR-', '#iCNjw5tR-%20', '#iCNjw5tR-<b>', `#iCNjw5tR-${'z'.repeat(2100)}`]) {
      expect(fromLink(broken, paints), broken).toMatchObject(at);
      expect(fromLink(broken, paints)?.words ?? {}, broken).toEqual({});
    }
  });

  it('are not moved to another house', () => {
    expect(fromTail('1gz2YOgs2WKqBMuAccxIxD', toTail('iCNjw5tR', words))).toEqual({});
  });

  it('are one line of what can be seen, and no longer than there is room for', () => {
    expect(clean('  Tere\n\tvana\u202eema\u0000 ', 80)).toBe('Tere vanaema');
    expect(clean(`a${'\u0301'.repeat(40)}`, 80).length).toBeLessThan(5);
    // what is not seen is nothing, and does not split a pile of marks into shorter ones
    for (const code of [0x200d, 0x200c, 0xad, 0x3164, 0x2800, 0xe0041, 0x34f, 0xfe0f]) expect(clean(String.fromCodePoint(code), 80), code.toString(16)).toBe('');
    expect(clean('a' + '\u0301\u0302\u200d'.repeat(20), 80).length).toBeLessThan(5);
    expect(clean('❤️ 👨‍👩‍👧 🏃🏽‍♀️', 80)).toBe('❤️ 👨‍👩‍👧 🏃🏽‍♀️');
    expect([...clean('🎆'.repeat(200), 80)]).toHaveLength(80);
    const long = fromTail('x', toTail('x', { address: 'õ'.repeat(500), from: '🎆'.repeat(500), words: 'ä'.repeat(500), frame: '1'.repeat(500), trees: '1'.repeat(500), yard: '1'.repeat(500), doors: '1'.repeat(500), panes: '1'.repeat(500), front: '1'.repeat(500), homes: '1'.repeat(500), lit: '1'.repeat(500), sign: 'š'.repeat(500), hand: 'z'.repeat(500) }));
    expect(Object.entries(long).map(([k, v]) => [k, [...String(v)].length])).toEqual(Object.entries(LONGEST));
  });

  it('are read past a field that this page does not know', () => {
    expect(fromTail('x', pack('x', [[9, 'kass'], [2, 'Mari'], [77, ''], [3, 'Tere']]))).toEqual({ from: 'Mari', words: 'Tere' });
  });
});
