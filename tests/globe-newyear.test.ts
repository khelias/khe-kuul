import { describe, expect, it } from 'vitest';
import { newYear } from '../web/src/globe/newyear.ts';

describe('newYear', () => {
  it('is from 30 December to 5 January, and turns at midnight', () => {
    const at = (month: number, day: number, hour = 12, minute = 0) => newYear(new Date(2026, month - 1, day, hour, minute));
    expect([at(12, 29, 23, 59), at(12, 30, 0), at(12, 31, 23, 59)]).toEqual([null, 'before', 'before']);
    expect([at(1, 1, 0), at(1, 5, 23, 59), at(1, 6, 0), at(6, 30)]).toEqual(['after', 'after', null, null]);
  });
});
