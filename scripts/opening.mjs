// How long somebody on a slow network waits for a sent house: the time from the tap on the link until the whole page is painted, the
// sharp picture is there, the globe is drawn and the house is in it, on each site given, side by side.
// The steps are not counted. Usage: node scripts/opening.mjs <link> <site>...
//   node scripts/opening.mjs '#mumm6wtgBQKxCUCFmc' https://kuul.khe.ee https://kuul-proov.khe.ee
import { chromium } from '@playwright/test';

const [link, ...sites] = process.argv.slice(2);
if (!link?.startsWith('#') || sites.length === 0) {
  console.error('usage: node scripts/opening.mjs <#link> <site>...');
  process.exit(1);
}
/** Mbit/s down and the milliseconds that an answer takes to begin. */
const NETWORKS = [[1.6, 150], [0.7, 300], [0.25, 600]];
const ROUNDS = 2;
const LONGEST_MS = 40_000;
const browser = await chromium.launch(process.platform === 'darwin' ? { args: ['--use-angle=metal', '--enable-gpu'] } : {});

async function opening(site, [mbit, latency]) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  await page.route('**/api/n/*', (r) => r.fulfill({ status: 204 }));
  await page.addInitScript(() => {
    window.came = {};
    const first = (what) => { window.came[what] ??= performance.now(); };
    const look = () => {
      if (document.querySelector('.still .sharp') && document.documentElement.dataset.still === undefined) first('sharp');
      if (document.querySelector('[data-globe] canvas')) first('globe');
      // the page writes there what is in the globe
      if (history.state) first('house');
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  const devtools = await context.newCDPSession(page);
  await devtools.send('Network.enable');
  await devtools.send('Network.emulateNetworkConditions', { offline: false, latency, downloadThroughput: mbit * 125_000, uploadThroughput: mbit * 60_000 });
  // a phone's processor
  await devtools.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.goto(`${site}/${link}`, { waitUntil: 'commit', timeout: LONGEST_MS });
  await page.waitForFunction(() => window.came.house, null, { timeout: LONGEST_MS }).catch(() => undefined);
  const came = await page.evaluate(() => ({ page: performance.getEntriesByName('first-contentful-paint')[0]?.startTime, ...window.came }));
  await context.close();
  return came;
}

for (const network of NETWORKS) {
  const all = await Promise.all(sites.map(async (site) => {
    const rounds = [];
    for (let i = 0; i < ROUNDS; i++) rounds.push(await opening(site, network));
    return rounds;
  }));
  sites.forEach((site, i) => {
    const say = (what) => `${what} ${all[i].map((r) => (r[what] ? (r[what] / 1000).toFixed(1) : 'none')).join('/')} s`;
    console.log(`${String(network[0])} Mbit/s  ${site}  ${['page', 'sharp', 'globe', 'house'].map(say).join(', ')}`);
  });
}
await browser.close();
