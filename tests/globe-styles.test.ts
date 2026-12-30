import { describe, expect, it } from 'vitest';
import { DOORS, FRAMES, styleOf, WALLS } from '../web/src/globe/styles.ts';
import { NO_FACTS, type HouseFacts } from '@khelias/geo/house/register';
import { NO_CHANGES, WINDOWS, windowKind } from '@khelias/geo/house/shape';

const { style: NONE } = NO_CHANGES;
const house = (n: number, h = 7) => ({ etak: String(n), h, tyyp: 10 });
const street = (facts: Partial<HouseFacts>, h?: number) => Array.from({ length: 60 }, (_, n) => styleOf(house(n, h), { ...NO_FACTS, ...facts }, NONE));
const walls = (facts: Partial<HouseFacts>, h?: number) => new Set(street(facts, h).map((s) => WALLS[s.wall]));
const doors = (facts: Partial<HouseFacts>, h?: number) => new Set(street(facts, h).map((s) => DOORS[s.door]));

describe('what a house is like when nobody has said', () => {
  it('has the walls that the register names, wood in its several ways', () => {
    expect(walls({ finish: 'brick' })).toEqual(new Set(['brick']));
    expect(walls({ finish: 'wood', year: 1960 })).toEqual(new Set(['wood', 'upright']));
    expect(walls({ finish: 'wood', year: 1900, thatch: true })).toContain('log');
    expect(walls({}, 20)).toEqual(new Set(['plaster']));
  });

  it('has the windows and the door of its age and size', () => {
    expect(styleOf(house(1), { ...NO_FACTS, year: 1975 }, NONE).panes).toBe(WINDOWS.indexOf(windowKind(1975)));
    expect(doors({ year: 1920 })).toEqual(new Set(['panel', 'plank']));
    expect(doors({ year: 2015 })).toEqual(new Set(['modern']));
    expect(doors({ year: 1975 }, 20)).toEqual(new Set(['double']));
  });

  it('has pale frames until this century, and then dark ones more often', () => {
    const dark = (year: number | null) => street({ year }).filter((s) => FRAMES[s.frame] !== '#f4efe4').length;
    expect([dark(null), dark(1938), dark(1975)]).toEqual([0, 0, 0]);
    expect(dark(2015)).toBeGreaterThan(30);
  });

  it('is the same every time, and not one for all', () => {
    expect(street({})).toEqual(street({}));
    expect(new Set(street({}).map((s) => s.paint)).size).toBeGreaterThan(2);
    expect(new Set(street({}).map((s) => s.chimney)).size).toBe(2);
  });

  it('takes what was chosen and leaves the rest', () => {
    const own = styleOf(house(1), NO_FACTS, { ...NONE, door: 3, wall: 0 });
    expect(own).toEqual({ ...styleOf(house(1), NO_FACTS, NONE), door: 3, wall: 0 });
  });
});
