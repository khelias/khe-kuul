import { describe, expect, it } from 'vitest';
import { paints } from '../web/content/copy/lumekuul.ts';
import { fromLink } from '../web/src/globe/link.ts';
import { house, withLowRoof } from '@khelias/geo/house/fixture';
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
  'a second door': '#6WGf1zEDTQhxUB2mhs-El5iliuq2HYiNR8xnkntkO0wDgp0ervNImL1LQwS3w',
};

describe('a link that people have sent', () => {
  // the snapshot is older than several doors, but for the last one. A change in it is a change in somebody's house:
  // the code is put right, never the snapshot
  it.each(Object.entries(LINKS))('draws the same house: %s', (name, link) => {
    const kept = fromLink(link, paints);
    if (!kept) throw new Error('not a link');
    expect(drawn(kept, name.includes('low roof') ? withLowRoof() : house())).toMatchSnapshot();
  });
});
