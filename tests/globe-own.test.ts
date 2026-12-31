import { describe, expect, it } from 'vitest';
import { colours, paints, timber } from '../web/content/copy/lumekuul.ts';
import { ownColours } from '../web/src/globe/own.ts';
import { PAINTS } from '../web/src/globe/styles.ts';
import { NO_FACTS, type HouseFacts } from '@khelias/geo/house/register';

const street = (facts: Partial<HouseFacts>) => Array.from({ length: 200 }, (_, n) => ownColours(String(n), { ...NO_FACTS, ...facts }));
const walls = (facts: Partial<HouseFacts>) => new Set(street(facts).map(({ color }) => colours.find((c) => c.hex === color)?.name));
const EVERY = [null, 1905, 1938, 1960, 1980, 1996, 2020].flatMap((year) => ([null, 'wood', 'plaster', 'brick', 'stone'] as const).map((finish) => ({ year, finish })));

describe('the colours of a house that nobody has painted', () => {
  it('are never the loud ones, and a link can hold each', () => {
    for (const { color, paint } of EVERY.flatMap(street)) {
      expect(['#ecc27a', '#a8483a', '#8fae94']).not.toContain(color);
      expect(paints).toContain(color);
      expect(PAINTS[paint]).toBeDefined();
      expect(PAINTS[paint]).not.toBe('#b23a2e');
    }
  });

  it('suit its age and its walls', () => {
    expect(walls({ finish: 'wood', year: 1920 })).toEqual(new Set(['Tuhmkollane', 'Beež', 'Valge', 'Hallikasroheline', 'Pruun', 'Tumepunane']));
    expect(walls({ finish: 'wood', year: 2015 })).toEqual(new Set(['Valge', 'Helehall', 'Hall', 'Tumehall', 'Pruun']));
    expect(walls({ finish: 'brick', year: 1975 })).toEqual(new Set(['Valge', 'Helehall', 'Tumepunane']));
    expect(new Set(street({ thatch: true, year: 1880 }).map((s) => s.color))).toEqual(new Set([timber]));
  });

  it('are the same every time', () => {
    expect(street({})).toEqual(street({}));
  });
});
