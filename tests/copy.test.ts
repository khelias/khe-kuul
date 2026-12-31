import { describe, expect, it } from 'vitest';
import { PAGES } from '../web/content/copy/index.ts';
import { inEnglish } from '../web/content/copy/lumekuul.en.ts';
import { render } from '../web/pages/lumekuul.ts';

describe('the English page', () => {
  it('has no Estonian left in it but an address and the way to the Estonian page', () => {
    const { t, names } = PAGES.en;
    const words = JSON.stringify([t, names]).replace(t.hint, '').replace('Pärnu', '');
    expect(words).not.toMatch(/[õäöüšž]/i);
    const seen = render('en').replace(/<script[^]*?<\/script>/g, '').replace(t.hint, '').replace(PAGES.et.t.language, '');
    const [et, en] = [PAGES.et.t, t].map((all) => Object.values(all).filter((v): v is string => typeof v === 'string'));
    // names and file names that are the same in both do not count
    for (const word of et?.filter((w) => w.length > 5 && !en?.includes(w)) ?? []) expect(seen).not.toContain(`>${word}<`);
  });

  it('is its own page for a search engine, and each names the other', () => {
    for (const [language, path] of [['et', '/'], ['en', '/en/']] as const) {
      const html = render(language);
      expect(html).toContain(`<html lang="${language}">`);
      expect(html).toContain(`<link rel="canonical" href="https://kuul.khe.ee${path}">`);
      for (const other of ['hreflang="et" href="https://kuul.khe.ee/"', 'hreflang="en" href="https://kuul.khe.ee/en/"', 'hreflang="x-default" href="https://kuul.khe.ee/"']) expect(html).toContain(other);
    }
    expect(render('en')).toContain('href="https://khe.ee/en/"');
  });

  it('says what the building register does, also terms with a comma inside, and leaves one it does not know', () => {
    expect(inEnglish('puit')).toBe('wood');
    expect(inEnglish('krohv, puit (vooder), väike- või suurplokk (vaht, mull, kergkruus, kärg, betoon jms), tellis')).toBe('plaster, wood cladding, blocks, brick');
    // the register has two spaces in some
    expect(inEnglish('bituumen või  pvc  plaat või rullmaterjal')).toBe('bitumen or PVC');
    expect(inEnglish('puit, savi')).toBeNull();
    expect(PAGES.et.told('puit')).toBe('puit');
  });

  it('keeps the map’s date with the Estonian one', () => {
    expect(PAGES.et.t.map).toMatch(/30\.11\.2026$/);
    expect(PAGES.en.t.map).toMatch(/30 November 2026$/);
  });
});
