import { describe, expect, it } from 'vitest';
import { placeOf } from '../web/src/globe/steps.ts';

describe('placeOf', () => {
  it('goes by the mark on the link, whatever else is added to it', () => {
    expect(placeOf('?grupp&fbclid=abc', 'https://l.facebook.com/')).toBe('grupp');
    expect(placeOf('?leht', '')).toBe('leht');
  });
  it('goes by the site before it when the mark is lost', () => {
    expect(placeOf('?fbclid=abc', 'https://lm.facebook.com/')).toBe('viafacebook');
    expect(placeOf('', 'https://www.reddit.com/')).toBe('viareddit');
    expect(placeOf('', 'android-app://com.reddit.frontpage/')).toBe('viareddit');
  });
  it('knows no other place', () => {
    expect(placeOf('', '')).toBeUndefined();
    expect(placeOf('?q=1', 'https://khe.ee/?facebook')).toBeUndefined();
    expect(placeOf('', 'https://notfacebook.com/')).toBeUndefined();
  });
});
