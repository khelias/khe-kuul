import { describe, expect, it } from 'vitest';
import { AWAY_MS, SOON_MS, watchForNewer } from '../web/src/globe/newer.ts';

const html = (script: string, style = 'a') => `<script src="/algus.js"></script>\n<script type="module" crossorigin="" src="/assets/index-${script}.js"></script><link rel="stylesheet" href="/assets/index-${style}.css">`;
const site = (script: string, style?: string) => () => Promise.resolve(new Response(html(script, style)));

/** A page that runs version `a`, with the site at `answer`, which a test may change. */
function open(answer: () => Promise<Response>) {
  const it = { answer, free: true, at: 0, loads: 0, asked: 0 };
  // a part that is loaded later puts its own files into the head
  const page = Object.assign(new EventTarget(), { hidden: false, head: { innerHTML: `${html('a')}<link rel="modulepreload" href="/assets/scene-a.js">` } });
  const line = new EventTarget();
  watchForNewer(page as unknown as Document, line, () => { it.asked++; return it.answer(); }, () => it.free, () => { it.loads++; }, () => it.at);
  const settled = async () => {
    await new Promise((done) => { setTimeout(done); });
    return [it.loads, it.asked];
  };
  const turn = (hidden: boolean) => { page.hidden = hidden; page.dispatchEvent(new Event('visibilitychange')); };
  const away = (ms: number) => {
    turn(true);
    it.at += ms;
    turn(false);
    return settled();
  };
  return { it, away, online: () => { line.dispatchEvent(new Event('online')); return settled(); } };
}

describe('a page that was left open', () => {
  it('is loaded again when it comes back after a while and a script or a style is newer', async () => {
    const page = open(site('b'));
    expect(await page.away(AWAY_MS - 1)).toEqual([0, 0]);
    expect(await page.away(AWAY_MS)).toEqual([1, 1]);
    expect(await open(site('a', 'b')).away(AWAY_MS)).toEqual([1, 1]);
  });

  it('stays when it is the newest, and is not asked about again before the next long while', async () => {
    const page = open(site('a'));
    expect(await page.away(AWAY_MS)).toEqual([0, 1]);
    expect(await page.away(1000)).toEqual([0, 1]);
    expect(await page.online()).toEqual([0, 1]);
  });

  it('is asked about again when the site did not answer, or not with the page', async () => {
    for (const bad of [() => Promise.reject(new Error('offline')), () => Promise.resolve(new Response(html('b'), { status: 503 })), () => Promise.resolve(new Response('<h1>Wi-Fi</h1>'))]) {
      const page = open(bad);
      expect(await page.away(AWAY_MS)).toEqual([0, 1]);
      page.it.answer = site('b');
      expect(await page.online()).toEqual([1, 2]);
    }
  });

  it('waits for the next time while something would be lost, also when the answer comes late', async () => {
    const page = open(site('b'));
    page.it.free = false;
    expect(await page.away(AWAY_MS)).toEqual([0, 0]);
    page.it.free = true;
    page.it.answer = () => { page.it.at += SOON_MS; return site('b')(); };
    expect(await page.away(1000)).toEqual([0, 1]);
    page.it.answer = site('b');
    expect(await page.away(1000)).toEqual([1, 2]);
  });
});
