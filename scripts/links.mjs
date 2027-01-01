// Opens every link of tests/globe-links.json, and the short ones given in SHORT_LINKS, on a site and looks that each brings
// its house. With a second site or a build's folder it first
// waits until the site serves the same page and code, so that both draw the same.
// The steps are not counted. Usage: node scripts/links.mjs https://kuul-proov.khe.ee [https://kuul.khe.ee | dist]
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const [site, other] = process.argv.slice(2);
if (!site) {
  console.error('usage: node scripts/links.mjs <site> [<other site or folder>]');
  process.exit(1);
}
const long = JSON.parse(readFileSync(new URL('../tests/globe-links.json', import.meta.url), 'utf8'));
// the same globe on the English page
const english = long.at(-1);
const links = [...long.map((l) => ({ name: `${l.version} ${l.name}`, link: l.link })), { name: `${english.version} ${english.name}, in English`, link: `en/${english.link}` },
  ...(process.env.SHORT_LINKS ?? '').split(/\s+/).filter(Boolean).map((link, i) => ({ name: `short ${String(i + 1)}`, link: link.replace(/^[^#]*?(en\/)?(?=#)/, '$1') }))];

let bad = 0;
const say = (ok, text) => { if (!ok) bad += 1; console.log(`${ok ? 'ok ' : 'BAD'} ${text}`); };

/** The page, whose files' names hold what is in them, and the small files that it names without that. */
const NAMED = ['en/', 'algus.js', 'tagasi.js'];
const read = async (at, file) => (at.startsWith('http') ? (await fetch(`${at}/${file}`, { cache: 'no-store' })).text() : readFileSync(`${at}/${file.replace(/(^|\/)$/, '$1index.html')}`, 'utf8'));
const whole = async (at) => (await Promise.all(['', ...NAMED].map((f) => read(at, f)))).join('\n')
  // Cloudflare adds a script of its own to a page, which the page's policy keeps from running
  .replace(/<script>(?:(?!<\/script>)[^])*__CF\$cv\$params(?:(?!<\/script>)[^])*<\/script>/g, '');
if (other) {
  // a deploy takes a moment to reach everywhere
  let same = false;
  for (let i = 0; i < 15 && !same; i++) {
    if (i) await new Promise((go) => { setTimeout(go, 2000); });
    // an address made just now is not found everywhere at once
    same = await whole(site).catch(() => null) === await whole(other);
  }
  say(same, `${site} serves the page of ${other}`);
}

const browser = await chromium.launch(process.platform === 'darwin' ? { args: ['--use-angle=metal', '--enable-gpu'] } : {});
async function opens({ name, link }) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  // these openings are not visitors' (estate ADR-061)
  await context.addCookies([{ name: 'khe-count', value: 'off', url: site }]);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  let byHand = false;
  page.on('request', (r) => { byHand ||= r.url().includes('/api/maja/'); });
  await page.route('**/api/n/**', (r) => r.fulfill({ status: 204 }));
  try {
    await page.goto(`${site}/${link}`);
    await page.locator('main[data-state="sent"]').waitFor({ timeout: 20_000 });
    await page.locator('[data-for="sent"] [data-shake]').click();
    await page.locator('main[data-state="visit"]').waitFor({ timeout: 30_000 });
    // without it in the store the ordinary house of its place opens, and nothing else says so
    if (byHand && !(await page.locator('[data-pass]').isVisible())) errors.push('the building made by hand is not in the store');
    say(errors.length === 0, `${name} ${errors.join('; ')}`);
  } catch (e) {
    say(false, `${name}: ${await page.locator('[data-status]').textContent().catch(() => '')} ${e.message.split('\n')[0]}`);
  } finally {
    await context.close();
  }
}
// a few at a time: each draws a globe
const waiting = [...links];
await Promise.all(Array.from({ length: 4 }, async () => { for (let l = waiting.shift(); l; l = waiting.shift()) await opens(l); }));
await browser.close();
console.log(bad ? `links: ${String(bad)} BAD` : `links: ${String(links.length)} open on ${site}`);
process.exit(bad ? 1 : 0);
