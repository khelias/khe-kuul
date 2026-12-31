// The snow globe's pictures, all of the page itself: ootab.webp, which stands there until the globe is drawn (the globe in a
// snowstorm with some of the room around it, its edges faded out), a small ootab-kohe.webp made of it, which is in the page
// itself and there before it, lumi.jpg, which a chat shows for a link (the storm with a light in it, KHE's cube), lumi-en.jpg, the same for the English page, and
// jaga.jpg, for who searches (a house in it). What the plates of the two in a chat say is kept in tests/lumi-plate.json, which a test compares
// with the copy.
// Run it again when the globe looks different: npm run build, then beside each other
//   npx wrangler dev        (with "remote": true on the bucket, for a house)
//   node scripts/pictures.mjs http://127.0.0.1:8787 [ootab|kohe|lumi|lumi-en|jaga]
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { PAGES, PATHS } from '../web/content/copy/index.ts';

const [at = 'http://127.0.0.1:8787', only] = process.argv.slice(2);
const SIDE = 1100;
const write = (name, file, folder = 'web/static') => {
  writeFileSync(`${folder}/${name}`, file);
  console.log(`${folder}/${name} ${String(Math.round(file.length / 1024))} kB`);
};
/** How much wider it is than the globe's box, as .still img in lumekuul.css has it. */
const WIDER = 1.3;
/** The pictures stand all year, so the new year's fireworks stay out of them. */
const ANY_DAY = new Date(2026, 1, 1);
// a Mac's own graphics: drawn in software the globe makes its picture coarser to keep up
const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu'] });
async function waiting() {
const page = await browser.newPage({ viewport: { width: 620, height: 844 }, deviceScaleFactor: 2 });
await page.clock.setFixedTime(ANY_DAY);
// a phone's box in a page that has the room on both sides of it
await page.addInitScript(() => {
  addEventListener('DOMContentLoaded', () => {
    document.head.append(Object.assign(document.createElement('style'), { textContent: '.globe{align-self:center;width:390px}header,.card,.bottom,.still{visibility:hidden}.card{position:absolute}' }));
  });
});
// a link opened again whose house is still on its way: nothing is on the plate
await page.addInitScript(() => { history.replaceState({}, ''); });
await page.route('**/api/eelvaade/**', () => undefined);
await page.goto(`${at}/#iCNjw5tR`);
await page.waitForSelector('[data-globe] canvas');
await page.waitForTimeout(4500);
const box = await page.locator('[data-globe]').boundingBox();
const side = Math.min(box.width, box.height) * WIDER;
const clip = { x: box.x + (box.width - side) / 2, y: box.y + (box.height - side) / 2, width: side, height: side };
const shot = (await page.screenshot({ clip })).toString('base64');
const webp = await page.evaluate(async ([png, side]) => {
  const img = new Image();
  img.src = `data:image/png;base64,${png}`;
  await img.decode();
  const canvas = Object.assign(document.createElement('canvas'), { width: side, height: side });
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, side, side);
  ctx.globalCompositeOperation = 'destination-in';
  for (const [x, y] of [[side, 0], [0, side]]) {
    const fade = ctx.createLinearGradient(0, 0, x, y);
    for (const [at, a] of [[0, 0], [0.11, 1], [0.89, 1], [1, 0]]) fade.addColorStop(at, `rgb(0 0 0 / ${String(a)})`);
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, side, side);
  }
  return canvas.toDataURL('image/webp', 0.74).split(',')[1];
}, [shot, SIDE]);
write('ootab.webp', Buffer.from(webp, 'base64'));
}

/** The same picture so small that it comes with the page: the page and it fit into a server's first answer. */
async function atOnce() {
  const page = await browser.newPage();
  const webp = await page.evaluate(async (whole) => {
    const img = new Image();
    img.src = `data:image/webp;base64,${whole}`;
    await img.decode();
    const canvas = Object.assign(document.createElement('canvas'), { width: 260, height: 260 });
    canvas.getContext('2d').drawImage(img, 0, 0, 260, 260);
    return canvas.toDataURL('image/webp', 0.45).split(',')[1];
  }, readFileSync('web/static/ootab.webp', 'base64'));
  write('ootab-kohe.webp', Buffer.from(webp, 'base64'), 'web/pages');
}

/** The house for who searches, or the storm that it is sent in. */
async function shared(name, language = 'et') {
  const { t, names } = PAGES[language];
  const chat = name.startsWith('lumi');
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2 });
  await page.clock.setFixedTime(ANY_DAY);
  await page.goto(`${at}${PATHS[language]}`);
  await page.locator('.start:not([hidden]) .wide[data-open="search"]').click();
  await page.getByRole('button', { name: names.places[0][0], exact: true }).click();
  await page.waitForSelector('main[data-state="shown"]');
  if (chat) {
    // an old build has the old words, and the picture would be kept as one with the new
    const served = await page.evaluate(async () => (await Promise.all([...document.scripts].filter((s) => s.src)
      .map(async (s) => (await fetch(s.src)).text()))).join('\n'));
    if (!served.includes(t.who)) throw new Error(`${at} does not say "${t.who}": npm run build first`);
    const link = await page.evaluate(() => location.href);
    await page.evaluate(() => { history.replaceState(null, '', location.href); });
    await page.goto('about:blank');
    await page.goto(link);
    await page.waitForSelector('[data-globe] canvas');
  }
  // the cube on the left, as large as a phone's small picture of it needs, and the globe on the right
  await page.addStyleTag({ content: 'main{display:block!important}.bottom,.card,.round,dialog,.rename{display:none!important}.globe{position:absolute!important;inset:26px 40px 26px 500px!important;margin:0!important}header{position:absolute!important;left:60px;top:240px;padding:0!important}.khe{gap:24px!important;font-size:76px!important}.khe img{width:140px;height:140px}' });
  await page.evaluate(() => dispatchEvent(new Event('resize')));
  await page.waitForTimeout(4500);
  write(name, await page.screenshot({ type: 'jpeg', quality: 80, scale: 'css' }));
  if (chat) write('lumi-plate.json', `${JSON.stringify({ ...JSON.parse(readFileSync('tests/lumi-plate.json', 'utf8')), [name]: t.who }, null, 1)}\n`, 'tests');
}

if (!only || only === 'ootab') await waiting();
if (!only || only === 'ootab' || only === 'kohe') await atOnce();
for (const [name, language] of [['lumi', 'et'], ['lumi-en', 'en'], ['jaga', 'et']]) if (!only || only === name) await shared(`${name}.jpg`, language);
await browser.close();
