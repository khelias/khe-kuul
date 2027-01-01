import { describe, expect, it } from 'vitest';
import { paints } from '../web/content/copy/lumekuul.ts';
import { fromLink } from '../web/src/globe/link.ts';
import { house, withLowRoof } from '@khelias/geo/house/fixture';
import { turnOf } from '../web/src/globe/place.ts';
import { drawn } from './globe-drawn.ts';

/** Links as the page of 2026-12-30 wrote them, for the made-up houses of @khelias/geo house/fixture. */
const LINKS = {
  'as it comes': '#iCNjw5tR',
  'a register that knows it': '#1wTfNDVxsN5l',
  'a door at the back': '#JyNgjSaDWors9UcjbXkqf',
  'a door on the gable, windows taken away and added': '#CPsvFAyGOvTtTL1LbMt05saqU1EBfORsKH8GYkiKXUlsBiD',
  'a double door': '#6WGbPXk8KUFJFXAxhh',
  'a low roof, open': '#7KjZZGYuiVi5ukGCdnea6EQzI1',
  'a low roof, closed by hand': '#2qHcjMJy8x8dXN',
  'windows of kind 0': '#4b2VXfrBHdj3moj',
  'windows of kind 1': '#9C50PqUPRsK0a9Z',
  'windows of kind 2': '#Dn7VI17dc6uxNUP',
  'windows of kind 3': '#IOA0ABkrmLVuApF',
  'windows of kind 4': '#MzCV2MO5wa6qyA5',
  'the north side in front, with its door': '#YPeWb6r4QdMFH68hfIpTOl97-1LfoYLhSp',
  'the gable in front, with its door': '#HCpLwVIFcabvOBzVXJbUCpub-5ZUeogPzs4',
  'the west in front, its door on a wall that is gone': '#HCpLwVTJSJRfY6Kst1vfw5oH-N0Yaq6d4GnJ',
  'a second door': '#6WGf1zEDTQhxUB2mhs-El5iliuq2HYiNR8xnkntkO0wDgp0ervNImL1LQwS3w',
  'three homes in a row': '#BEWjGz9dArHNhhGdaVg6y-1jruonhDihfmin87a',
  'three homes in a row, one\'s own lit': '#BEWjGz9dArHNhhGdaVg6y-89hwrEBnHWjadAbvmOROJf',
  'two homes, one\'s own with its door in the gable, and lit': '#HCpLuotUc1OqjHNzS7dLwVYe-1yTX7PBJ94EHIX2CHM5Bc',
  'two homes to the left of the gable with one\'s own door': '#HCpLuotUc1OqjHNzS7dLwVYe-89hwkZyh3RTJR9wEx36wxf',
  'one window lit': '#BEWjGz9dArHNhhGdaVg6y-9GBca4LTGdsxYuldPyz05wWXXp',
  'two of glass from the floor, and a large one': '#EPVuGtdznD67qjAluRO0L6VBrX42Fu4egeWfA7LaReEL-11JT6CtoBfPClacfDvTxB3Nntb3eoSWbOqbR6mxJl8S9',
};

describe('a link that people have sent', () => {
  // the snapshot is older than several doors, but for the last one. A change in it is a change in somebody's house:
  // the code is put right, never the snapshot
  it.each(Object.entries(LINKS))('draws the same house: %s', (name, link) => {
    const kept = fromLink(link, paints);
    if (!kept) throw new Error('not a link');
    expect(drawn(kept, name.includes('low roof') ? withLowRoof() : house())).toMatchSnapshot();
  });

  it('keeps the same side in front when a new survey has measured the house along its other axis', () => {
    const kept = fromLink(LINKS['the north side in front, with its door'], paints);
    if (!kept) throw new Error('not a link');
    const across = (v: readonly number[]) => v.map((_, i) => [-(v[i + 2] ?? 0), v[i] ?? 0, v[i - 2] ?? 0][i % 3] ?? 0);
    const again = house({ northDeg: 90, size: [8, 6.2, 12], walls: across(house().walls), roofs: across(house().roofs) });
    // north is where its x grows now
    expect(turnOf(again, kept.changes.door, kept.front)).toBe(90);
    expect(drawn(kept, again).door).toBe('4 0 1 0 1.1');
  });
});
