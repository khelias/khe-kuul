import { gzipSync } from 'node:zlib';
import { blueprint } from '../houses/mamma.ts';
import { expect as baseExpect, test, type Page, type Route } from '@playwright/test';
import { paints } from '../web/content/copy/lumekuul.ts';
import { bare, fromLink, toLink } from '../web/src/globe/link.ts';
import { ownColours } from '../web/src/globe/own.ts';
import { lock, unlock } from '../web/src/globe/short.ts';
import { NO_FACTS } from '@khelias/geo/house/register';
import { NO_CHANGES } from '@khelias/geo/house/shape';
import { house, record, withLowRoof } from '@khelias/geo/house/fixture';

const LINK = toLink({ code: '', x: 500250, y: 6500250, color: '#a8483a', facts: NO_FACTS, changes: NO_CHANGES }, paints);
const LETTER = toLink({ code: '', x: 500250, y: 6500250, color: '#a8483a', facts: NO_FACTS, changes: NO_CHANGES, words: { address: 'Männi tee 7', from: 'Mari', words: 'Tere, vanaema!' } }, paints);
/** No tile here has a house there. */
const NOWHERE = toLink({ code: '', x: 600250, y: 6600250, color: '#a8483a', facts: NO_FACTS, changes: NO_CHANGES }, paints);

// the globe's first frame is slow on a busy machine with software WebGL
const expect = baseExpect.configure({ timeout: 30_000 });
test.describe.configure({ timeout: 90_000 });
// a quarter of the pixels: what is drawn is looked at by hand, not here
test.use({ deviceScaleFactor: 0.5 });

const at = (over: Record<string, string>) => ({
  ipikkaadress: 'Männi tee 7, Näidisküla, Näidisvald, Harju maakond', aadresstekst: 'Männi tee 7',
  tunnus: '199900001', ads_oid: 'EE99900001', koodaadress: '370000000000000000000000000000001',
  viitepunkt_x: '500250', viitepunkt_y: '6500250', ...over,
});

/** The pages whose short links are kept by the real Worker: the others send the long one, whatever the tests before them have used up. */
const withStore = new WeakSet<Page>();

/** The square with the invented house: the large one that an address asks for, and the small one that a link does. */
const HERE = /\/api\/eelvaade\/(v1\/1000_13000|v2\/2001_26001)$/;
/** The invented tile is the only one there is, and nothing goes out to the state's servers. */
async function open(page: Page, search: 'ok' | 'down' = 'ok', hash = '', fresh = false): Promise<void> {
  await page.route(/\/api\/eelvaade\/(?!v1\/1000_13000$|v2\/200[01]_2600[01]$)/, (r) => r.fulfill({ status: 404, json: { status: 'not_found' } }));
  await page.route('https://livekluster.ehr.ee/**', (r) => r.fulfill({ status: 503 }));
  await page.route('https://kaart.maaamet.ee/**', (r) => r.fulfill({ status: 503 }));
  await page.route('https://gsavalik.envir.ee/**', (r) => r.fulfill({ status: 503 }));
  await page.route('https://inaadress.maaamet.ee/**', (r) => {
    if (search === 'down') return r.fulfill({ status: 503 });
    const asked = new URL(r.request().url()).searchParams.get('address') ?? '';
    // a number from the register, as the random pick asks: the same home answers to any of them
    if (/^\d{9}$/.test(asked)) return r.fulfill({ json: { addresses: [at({ tunnus: asked })] }, headers: { 'access-control-allow-origin': '*' } });
    const known = asked.startsWith('Männi');
    const shed = at({ tunnus: '199900002', ads_oid: 'ME99900002', viitepunkt_x: '500264', viitepunkt_y: '6500252' });
    return r.fulfill({ json: { addresses: known ? [shed, at({})] : [] }, headers: { 'access-control-allow-origin': '*' } });
  });
  if (!withStore.has(page)) await page.route('**/api/l/*', (r) => r.fulfill({ status: 503 }));
  await page.route('**/api/maja/*', (r) => (r.request().url().endsWith('/mamma') ? r.fulfill({ json: blueprint }) : r.fulfill({ status: 404, json: {} })));
  // only the part after # changes: the page would not load again
  if (fresh) await page.goto('about:blank');
  await page.goto(`/${hash}`);
}

const globe = (page: Page) => page.locator('[data-globe]');
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
/** Lets the globe move for so many seconds of its own time, in which a frame is never longer than 0.04 s (`frame` in `globe/scene.ts`):
 * by the clock a slow machine would still be in the middle of it. */
const moves = (page: Page, seconds: number) => page.evaluate((s) => new Promise<void>((done) => {
  let [moved, last] = [0, performance.now()];
  const frame = (now: number) => {
    moved += Math.min(0.04, Math.max(0, now - last) / 1000);
    last = now;
    if (moved < s) requestAnimationFrame(frame);
    else done();
  };
  requestAnimationFrame(frame);
}), seconds);
/** Opens the panel and waits until the house has come near, so that a spot of the page stays on the same spot of it. */
async function putRight(page: Page): Promise<void> {
  await button(page, 'Muuda').click();
  await moves(page, 1);
}
/** What the link holds, asked of the page itself: page.url() may lag a tap behind, and one tap more undoes the last. */
const keptIn = async (page: Page) => fromLink(await page.evaluate(() => location.hash), paints);
/** Shakes a sent globe, which then shows its house. */
async function reveal(page: Page): Promise<void> {
  await button(page, 'Raputa').click();
  await expect(button(page, 'Pane oma maja lumekuuli')).toBeVisible();
  await settled(page);
}
/** For a moment after a sent house came out, a tap on the buttons is still a shake. */
const settled = (page: Page) => page.waitForTimeout(900);
const said = (page: Page) => page.locator('[data-status]');

/** Opens the search and types. */
async function type(page: Page, text: string): Promise<void> {
  await button(page, 'Kirjuta oma aadress').click();
  await page.getByRole('combobox', { name: 'Aadress' }).fill(text);
}
async function home(page: Page): Promise<void> {
  await type(page, 'Männi tee 7');
  await page.getByRole('option').click();
  await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7');
}

test('an empty globe waits for an address, gives its home, and a shake, a tap and the phone move it', async ({ page }) => {
  await open(page);
  await expect(button(page, 'Raputa')).toHaveCount(0);
  await type(page, 'Männi tee 7');
  await expect(page.getByRole('option')).toHaveCount(1);
  await page.getByRole('combobox', { name: 'Aadress' }).press('Enter');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7');
  await expect(said(page)).toHaveText('');

  await button(page, 'Raputa').click();
  await expect(globe(page)).toHaveAttribute('data-shaken', '1');
  await globe(page).click();
  await expect(globe(page)).toHaveAttribute('data-shaken', '2');

  // turning it is not a tap
  const box = await globe(page).boundingBox();
  if (!box) throw new Error('no globe');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 90, box.y + box.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect(globe(page)).toHaveAttribute('data-shaken', '2');

  const move = (x: number) =>
    page.evaluate((v) => window.dispatchEvent(new DeviceMotionEvent('devicemotion', { acceleration: { x: v, y: 0, z: 0 } })), x);
  await move(3);
  await expect(said(page)).toHaveText('Raputa telefoni.');
  await expect(globe(page)).toHaveAttribute('data-shaken', '2');
  await move(18);
  await expect(globe(page)).toHaveAttribute('data-shaken', '3');
});

test('the colours of an own house are asked once it is there, and go with its link', async ({ page }) => {
  await open(page);
  await home(page);
  await expect(page.getByText('Mis värvi on maja?')).toBeVisible();
  await button(page, 'Helehall').click();
  await button(page, 'Tumehall').click();
  await button(page, 'Sobib').click();
  await expect(button(page, 'Tumehall')).toHaveCount(0);
  await expect(page.getByText('Mis värvi on aknaraamid?')).toBeVisible();
  await button(page, 'Tumehallid raamid').click();
  await expect(button(page, 'Tumehallid raamid')).toHaveAttribute('aria-pressed', 'true');
  await button(page, 'Sobib').click();
  await expect(page.getByText('Mida õue panna?')).toBeVisible();
  await button(page, 'Koer').click();
  await button(page, 'Auto').click();
  await button(page, 'Koer').click();
  await button(page, 'Lumememmi: 1').click();
  await expect(button(page, 'Lumememmi: 2')).toBeVisible();
  await expect(button(page, 'Auto')).toHaveAttribute('aria-pressed', 'true');
  await button(page, 'Sobib').click();
  await expect(button(page, 'Sobib')).toHaveCount(0);
  const kept = await keptIn(page);
  expect(kept?.yard).toEqual({ men: 2, dog: false, cat: false, car: true, sledge: false });
  expect([kept?.color, kept?.changes.style.frame, kept?.words?.address]).toEqual(['#6b7887', 1, 'Männi tee 7']);
  // it is asked once
  await putRight(page);
  await button(page, 'Valmis').click();
  await page.waitForTimeout(5000);
  await expect(button(page, 'Sobib')).toHaveCount(0);
});

test('a globe that was made is found again on the same device, and one that was sent is not kept', async ({ page }) => {
  await open(page);
  await expect(button(page, 'Sinu lumekuulid')).toHaveCount(0);
  await home(page);
  await putRight(page);
  await button(page, 'Punane').click();
  const link = await page.evaluate(() => location.hash);
  await open(page);
  await button(page, 'Sinu lumekuulid').click();
  await button(page, 'Männi tee 7').first().click();
  await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7');
  await expect(button(page, 'Jaga')).toBeVisible();
  expect(await page.evaluate(() => location.hash)).toBe(link);

  await open(page);
  await button(page, 'Sinu lumekuulid').click();
  // no keyboard over them
  await expect(button(page, 'Männi tee 7')).toBeFocused();
  await button(page, 'Eemalda nimekirjast: Männi tee 7').click();
  await expect(button(page, 'Männi tee 7')).toHaveCount(0);
  await open(page, 'ok', link);
  await expect(button(page, 'Raputa')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('kuulid'))).toBe('[]');
});

test('the house is put right, and a link brings the same house to somebody else', async ({ page }) => {
  // two globes and dozens of taps, all drawn in software
  test.setTimeout(180_000);
  await open(page);
  await home(page);
  await putRight(page);
  await button(page, 'Punane').click();
  await expect(button(page, 'Punane')).toHaveAttribute('aria-pressed', 'true');
  const kept = () => keptIn(page);
  expect((await kept())?.color).toBe('#a8483a');

  // the wall stands somewhere in the globe, and has room for one more only here and there: touch all over it
  const box = await globe(page).boundingBox();
  if (!box) throw new Error('no globe');
  const touch = async (until: () => Promise<boolean>) => {
    for (let i = 0; i < 300 && !(await until()); i++) {
      await page.mouse.click(box.x + box.width * (0.3 + 0.65 * ((i * 0.618) % 1)), box.y + box.height * (0.4 + 0.35 * ((i * 0.755) % 1)));
    }
    expect(await until()).toBe(true);
  };
  await button(page, 'Tellis').click();
  await expect(button(page, 'Tellis')).toHaveAttribute('aria-pressed', 'true');

  await button(page, 'Uksed').click();
  await button(page, 'Kahe poolega uks').click();
  await button(page, 'Sinine uks').click();
  expect((await kept())?.changes.style).toMatchObject({ wall: 4, panes: null, door: 4, paint: 2 });
  await expect(button(page, 'Võta ära')).toHaveCount(0);
  // it is no row house
  await expect(page.getByText('Kodusid majas')).toBeHidden();
  // as with the windows, a touch of a bare wall puts one more there, like the one in hand
  await touch(async () => (await kept())?.changes.doors.length === 1);
  const door = (await kept())?.changes.door;
  expect(door).toBeTruthy();
  expect((await kept())?.changes.doors).toMatchObject([{ kind: 4, paint: 2 }]);
  await button(page, 'Klaasiga uks').click();
  await button(page, 'Valge uks').click();
  expect((await kept())?.changes).toMatchObject({ door, doors: [{ kind: 2, paint: 4 }], style: { door: 4, paint: 2 } });
  await expect(button(page, 'Klaasiga uks')).toHaveAttribute('aria-pressed', 'true');
  // taken away and put there again: this small house has no sure room for a third
  await button(page, 'Võta ära').click();
  expect((await kept())?.changes.doors ?? []).toHaveLength(0);
  await touch(async () => (await kept())?.changes.doors.length === 1);
  await button(page, 'Aknad').click();
  await touch(async () => {
    const changes = (await kept())?.changes;
    return (changes?.gone.length ?? 0) + (changes?.added.length ?? 0) > 0;
  });
  await button(page, 'Valmis').click();
  await expect(button(page, 'Jaga')).toBeVisible();

  const link = page.url();
  // the one who made it keeps the buttons over a reload
  await page.reload();
  await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7');
  await putRight(page);
  await button(page, 'Uksed').click();
  // only a house that shows more than one door has something to take away
  await expect(button(page, 'Võta ära')).toBeVisible();
  await button(page, 'Valmis').click();

  // one globe drawn at a time
  await page.goto('about:blank');
  const other = await page.context().newPage();
  await open(other, 'ok', new URL(link).hash);
  await expect(globe(other)).toHaveAttribute('data-shown', 'Männi tee 7');
  expect(new URL(other.url()).hash).toBe(new URL(link).hash);
  await reveal(other);
  await expect(button(other, 'Jaga')).toHaveCount(0);
});

test('the address in a link is written on its own house, and not on a neighbour that is nearest', async ({ page }) => {
  const sent = (x: number, address: string) => toLink({ code: '', x, y: 6500250, color: '#a8483a', facts: NO_FACTS, changes: NO_CHANGES, words: { address } }, paints);
  await open(page, 'ok', sent(500250, 'Männi tee 7 // Kase 2'));
  await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7 // Kase 2');
  // that house is gone from the map
  await open(page, 'ok', sent(500260, 'Kase 4'), true);
  await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7');
});

/** The state's map with a street on one side of the house and nothing else, after `ms`. */
async function streetTo(page: Page, side: 'north' | 'south', ms = 0): Promise<void> {
  const y = 6500250 + (side === 'north' ? 20 : -20);
  await page.route('https://gsavalik.envir.ee/**', async (r) => {
    if (ms > 0) await new Promise((done) => { setTimeout(done, ms); });
    const street = { geometry: { type: 'LineString', coordinates: [[500190, y], [500310, y]] }, properties: { nimetus: 'Männi tee', tyyp_tekst: 'Tänav' } };
    await r.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { features: r.request().url().includes('e_501_tee_j') ? [street] : [] } }).catch(() => undefined);
  });
}

test('a carport that the register tells of is open at once, and a tap on its roof closes it', async ({ page }) => {
  await open(page);
  // the carport's own front is a long wall's
  await streetTo(page, 'south');
  await page.route(HERE, (r) => r.fulfill({ json: { buildings: [withLowRoof()] } }));
  await page.route('https://livekluster.ehr.ee/**', (r) => r.fulfill({
    headers: { 'access-control-allow-origin': '*' },
    json: { ehitis: {
      ehitiseAndmed: { esmaneKasutus: '2008' },
      ehitisePohiandmed: { maxKorrusteArv: '1', maaalusteKorrusteArv: '0', ehitisalunePind: '120', suletud_netopind: '80' },
    } },
  }));
  await home(page);
  const opened = async () => (await keptIn(page))?.changes.open;
  expect(await opened()).toHaveLength(1);
  await putRight(page);
  await button(page, 'Varjualune').click();
  const box = await globe(page).boundingBox();
  if (!box) throw new Error('no globe');
  for (let i = 0; i < 48 && (await opened())?.length; i++) {
    await page.mouse.click(box.x + box.width * (0.25 + 0.07 * (i % 8)), box.y + box.height * (0.65 - 0.05 * Math.floor(i / 8)));
  }
  expect(await opened()).toEqual([]);
  // closed by hand stays closed
  await page.reload();
  await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7');
  expect(await opened()).toEqual([]);
});

test('a page with a house names no other address that a browser would share in place of its link', async ({ page }) => {
  await open(page);
  // for a search engine, which sees only the empty globe
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://kuul.khe.ee/');
  await expect(page.locator('meta[property="og:url"]')).toHaveCount(0);
  await home(page);
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  // a sent one also while it is on its way
  await page.route('**/api/eelvaade/**', () => undefined);
  await open(page, 'ok', LINK, true);
  await expect(page.locator('main')).toHaveAttribute('data-state', 'sent');
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
});

test('a link opens with its words also when an app has added to it or has written its # in another way', async ({ page }) => {
  for (const changed of [`${LETTER}?fbclid=IwAR0_x-y`, `${LETTER}.`, `%23${LETTER.slice(1)}`]) {
    await open(page, 'ok', changed, true);
    await expect(page.getByText('„Tere, vanaema!“'), changed).toBeVisible();
    await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7');
    expect(await page.evaluate(() => location.pathname + location.hash)).toBe(`/${LETTER}`);
  }
  await page.goto('/puudub');
  await expect(page.getByText('Sellist lehte ei ole.')).toBeVisible();
});

test('a link asks for the small squares of the map, and an address for the large one that its other buildings are in', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (r) => { const square = /eelvaade\/(.+)$/.exec(r.url())?.[1]; if (square) asked.push(square); });
  await open(page, 'ok', LETTER);
  await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7');
  // the house stands where four of them meet
  expect([...new Set(asked)].sort()).toEqual(['v2/2000_26000', 'v2/2000_26001', 'v2/2001_26000', 'v2/2001_26001']);
  asked.length = 0;
  await open(page, 'ok', '', true);
  await home(page);
  expect([...new Set(asked)]).toEqual(['v1/1000_13000']);
});

/** What a tap on the switch leaves: which page, whose globe, and its link. */
const stands = (page: Page) => page.evaluate(() => ({ path: location.pathname, hash: location.hash, lang: document.documentElement.lang }));

test('the English page makes a globe whose link opens in English', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await open(page, 'ok', 'en/');
  await expect(page).toHaveTitle('Your home in a snow globe | KHE');
  await button(page, 'Find a house in Estonia').click();
  await page.getByRole('combobox', { name: 'Address' }).fill('Männi tee 7');
  await page.getByRole('option').click();
  await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7');
  await button(page, 'Share').click();
  await page.getByLabel('A few words with it').fill('Hello, grandma!');
  await button(page, 'Copy the link').click();
  await expect(page.getByText('The link is copied. Paste it into a message.')).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(new URL(link).pathname).toBe('/en/');
  await page.goto('about:blank');
  // as an app may write it
  await page.goto(link.replace('#', '%23'));
  await expect(page.getByText('“Hello, grandma!”')).toBeVisible();
  // in a tab of its own, as whoever gets it has no history here
  const other = await page.context().newPage();
  await open(other, 'ok', link.slice(link.indexOf('/en/') + 1));
  await expect(other.getByText('Somebody sent you a snow globe')).toBeVisible();
  await button(other, 'Shake').click();
  await expect(button(other, 'Make your own globe')).toBeVisible();
});

test('the menu of KHE\'s other pages opens the globe in their language, and is counted once', async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }); });
  const counted: string[] = [];
  await page.route('**/api/n/*', (r) => { counted.push(new URL(r.request().url()).pathname); return r.fulfill({ status: 204 }); });
  await open(page, 'ok', '?lang=en');
  await expect(button(page, 'Find a house in Estonia')).toBeVisible();
  await expect.poll(() => page.url()).toMatch(/\/en\/$/);
  await page.goto('about:blank');
  await page.goto('/en/?lang=et');
  await expect(button(page, 'Kirjuta oma aadress')).toBeVisible();
  await page.goto('about:blank');
  await page.goto('/?lang=et');
  await expect(button(page, 'Kirjuta oma aadress')).toBeVisible();
  await expect.poll(() => counted).toEqual(['/api/n/opened', '/api/n/opened', '/api/n/opened']);
});

test('one\'s own globe stays one\'s own in the other language, also after "Back"', async ({ page }) => {
  await open(page);
  await home(page);
  const { hash } = await stands(page);
  await page.getByRole('link', { name: 'In English' }).click();
  await expect(button(page, 'Share')).toBeVisible();
  await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7');
  expect(await stands(page)).toEqual({ path: '/en/', hash, lang: 'en' });
  await page.goBack();
  await expect(button(page, 'Jaga')).toBeVisible();
  expect(await stands(page)).toEqual({ path: '/', hash, lang: 'et' });
});

test('a sent globe is under the snow in the other language too, and stays out of it once it was shaken', async ({ page }) => {
  await open(page, 'ok', LETTER);
  // a link from before there was another language
  expect((await stands(page)).path).toBe('/');
  await expect(page.locator('main')).toHaveAttribute('data-state', 'sent');
  await page.getByRole('link', { name: 'In English' }).click();
  await expect(page.getByText('“Tere, vanaema!”')).toBeVisible();
  await expect(page.locator('main')).toHaveAttribute('data-state', 'sent');
  await button(page, 'Shake').click();
  await expect(button(page, 'Make your own globe')).toBeVisible();
  await page.getByRole('link', { name: 'Eesti keeles' }).click();
  await expect(button(page, 'Pane oma maja lumekuuli')).toBeVisible();
  await expect(page.getByText('„Tere, vanaema!“')).toBeVisible();
  expect(await stands(page)).toEqual({ path: '/', hash: LETTER, lang: 'et' });
  await page.goBack();
  await expect(button(page, 'Make your own globe')).toBeVisible();
  await expect(page.getByText('“Tere, vanaema!”')).toBeVisible();
});

test('the switch takes a sent globe along also before the page\'s own script is there, and into a new tab', async ({ page }) => {
  await open(page);
  await page.route('**/assets/lumekuul-*.js', () => undefined);
  await page.goto('about:blank');
  await page.goto(`/${LETTER}`, { waitUntil: 'commit' });
  const [tab] = await Promise.all([page.context().waitForEvent('page'), page.getByRole('link', { name: 'In English' }).click({ button: 'middle' })]);
  await expect.poll(() => tab.url()).toContain(`/en/${LETTER}`);
  await page.getByRole('link', { name: 'In English' }).click();
  // asked of the browser, since the page itself is between two documents
  await expect.poll(() => page.url()).toMatch(/\/en\/#/);
  expect(page.url().endsWith(`/en/${LETTER}`)).toBe(true);
});

test('the English start page fits a small phone, also with globes made before @phone', async ({ page }) => {
  await open(page, 'ok', 'en/');
  await button(page, 'Find a house in Estonia').click();
  await page.getByRole('combobox', { name: 'Address' }).fill('Männi tee 7');
  await page.getByRole('option').click();
  await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7');
  await page.goto('about:blank');
  await page.goto('/en/');
  await expect(button(page, 'Your globes')).toBeVisible();
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 700 });
    const row = await page.locator('[data-for="empty"]').boundingBox();
    const last = await button(page, 'Your globes').evaluate((b) => { const r = document.createRange(); r.selectNodeContents(b); return r.getBoundingClientRect().right; });
    expect(last, String(width)).toBeLessThanOrEqual((row?.x ?? 0) + (row?.width ?? 0));
  }
});

test('a link whose house does not come at first is tried again, and once more when the person is back', async ({ page }) => {
  await open(page);
  let down = 1;
  await page.route(HERE, (r) => (down-- > 0 ? r.abort() : r.fallback()));
  await open(page, 'ok', LETTER, true);
  await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7');
  down = Infinity;
  await open(page, 'ok', LETTER, true);
  await expect(said(page)).toHaveText(/ei saa praegu kätte/);
  await expect(page.getByText('„Tere, vanaema!“')).toBeVisible();
  down = 0;
  await page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); });
  await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7');
});

test('a link with a number says so when the register is silent, and shows no neighbour for its house', async ({ page }) => {
  const numbered = toLink({ code: '199900009', x: 500262, y: 6500250, color: '#a8483a', facts: NO_FACTS, changes: NO_CHANGES }, paints);
  await open(page, 'ok', numbered);
  await expect(said(page)).toHaveText(/ei saa praegu kätte/);
  await expect(globe(page)).not.toHaveAttribute('data-shown');
  expect(await page.evaluate(() => location.hash)).toBe(numbered);
  // one that it no longer knows is another matter: the nearest house, as such a link has always opened
  await page.route('https://livekluster.ehr.ee/**', (r) => r.fulfill({ status: 400, headers: { 'access-control-allow-origin': '*' }, json: { message: 'Building Not Found!' } }));
  await page.goto('about:blank');
  await page.goto(`/${numbered}`);
  await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7');
});

test('a link whose house does not come is asked for again by itself', async ({ page }) => {
  await page.clock.install();
  await open(page);
  let down = true;
  // the register stays silent: a house on the map does not wait for it
  await page.route('https://livekluster.ehr.ee/**', (r) => r.abort());
  await page.route(HERE, (r) => (down ? r.abort() : r.fallback()));
  await open(page, 'ok', LETTER, true);
  await page.clock.runFor(8000);
  await expect(said(page)).toHaveText(/ei saa praegu kätte/);
  // it asks behind the page, whose words and buttons stay, and waits while somebody reads
  await page.clock.runFor(11_000);
  await expect(button(page, 'Kirjuta oma aadress')).toBeVisible();
  await expect(said(page)).toHaveText(/ei saa praegu kätte/);
  await button(page, 'Mis siin on päris?').click();
  down = false;
  await page.clock.runFor(70_000);
  await expect(globe(page)).not.toHaveAttribute('data-shown');
  await page.keyboard.press('Escape');
  await page.clock.runFor(11_000);
  await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7');
});

for (const file of ['lumekuul', 'scene']) {
  test(`a page whose ${file} script is not there yet is loaded again by itself`, async ({ page }) => {
    let missing = 2;
    await page.route(`**/assets/${file}-*.js`, (r) => (missing-- > 0 ? r.fulfill({ status: 404, body: '' }) : r.fallback()));
    await open(page, 'ok', LETTER, true);
    await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7', { timeout: 20_000 });
    expect(missing).toBeLessThan(0);
    expect(await page.evaluate(() => sessionStorage.getItem('again'))).toBeNull();
  });
}

test('a page is not loaded again for somebody else\'s script, nor from under somebody who types', async ({ page }) => {
  let loads = 0;
  page.on('load', () => { loads++; });
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => { document.head.append(Object.assign(document.createElement('script'), { src: 'https://example.com/x.js' })); });
  });
  await open(page);
  await page.waitForTimeout(3000);
  expect(loads).toBe(1);
  await page.route('**/assets/scene-*.js', (r) => r.fulfill({ status: 404, body: '' }));
  await page.reload();
  await button(page, 'Kirjuta oma aadress').click();
  await page.waitForTimeout(3000);
  expect(loads).toBe(2);
  await page.keyboard.press('Escape');
  await expect.poll(() => loads, { timeout: 10_000 }).toBeGreaterThan(2);
});

test('a register that does not answer at first is asked once more before the house is made', async ({ page }) => {
  await open(page);
  let down = 1;
  await page.route('https://livekluster.ehr.ee/**', (r) => (down-- > 0 ? r.abort() : r.fulfill({ json: record, headers: { 'access-control-allow-origin': '*' } })));
  await home(page);
  expect((await keptIn(page))?.facts?.floors).toBe(Number(record.ehitis.ehitisePohiandmed.maxKorrusteArv));
});

test('the plate says what its maker writes there, also to who gets the globe, and the address again once that is wiped off', async ({ page }) => {
  await open(page);
  await home(page);
  /** Taps the brass itself: it is a drawing, so by where it is. */
  const tapPlate = async () => {
    const box = await page.locator('[data-globe] canvas').boundingBox();
    if (!box) throw new Error('no globe');
    const sheet = page.getByRole('dialog', { name: 'Mis sildile kirjutada?' });
    for (let y = 0.45; y < 0.9 && !(await sheet.isVisible()); y += 0.03) {
      await page.mouse.click(box.x + box.width / 2, box.y + box.height * y);
      await page.waitForTimeout(50);
    }
    await expect(sheet).toBeVisible();
  };
  const sign = page.getByLabel('Mis sildile kirjutada?');
  await tapPlate();
  await expect(sign.last()).toHaveValue('Männi tee 7');
  await page.keyboard.type('Vanaema juures');
  await expect(globe(page)).toHaveAttribute('data-shown', 'Vanaema juures');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  /** The link follows the letters a little later. */
  const words = () => expect.poll(async () => (await keptIn(page))?.words);
  await words().toEqual({ address: 'Männi tee 7', sign: 'Vanaema juures' });

  const link = await page.evaluate(() => location.hash);
  await open(page, 'ok', link, true);
  await expect(globe(page)).toHaveAttribute('data-shown', 'Vanaema juures');
  await reveal(page);
  // what was sent is not written on: a tap on its plate shakes it, as anywhere on the globe
  const box = await page.locator('[data-globe] canvas').boundingBox();
  if (!box) throw new Error('no globe');
  for (let y = 0.45; y < 0.7; y += 0.03) await page.mouse.click(box.x + box.width / 2, box.y + box.height * y);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  // putting it right and sending it back leaves the plate as it came
  await button(page, 'Muuda').click();
  await button(page, 'Kollane').click();
  await button(page, 'Valmis').click();
  await words().toEqual({ address: 'Männi tee 7', sign: 'Vanaema juures' });

  await tapPlate();
  await page.keyboard.press('Backspace');
  await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7');
  await page.keyboard.press('Enter');
  await button(page, 'Teine maja').click();
  await expect(page.getByRole('combobox', { name: 'Aadress' })).toBeFocused();
  await words().toEqual({ address: 'Männi tee 7' });
});

test('a long address stays whole under the plate, and a link that comes while it is open is not written over', async ({ page }) => {
  const long = 'Tallinna maantee 12 // Pärnu maantee 34-5';
  await open(page, 'ok', toLink({ code: '', x: 500250, y: 6500250, color: '#a8483a', facts: NO_FACTS, changes: NO_CHANGES, words: { address: long } }, paints));
  await reveal(page);
  await button(page, 'Muuda').click();
  await button(page, 'Kollane').click();
  await button(page, 'Valmis').click();
  await page.locator('[data-open="sign"]').press('Enter');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Backspace');
  await expect(globe(page)).toHaveAttribute('data-shown', long.slice(0, -1));
  await page.keyboard.type('5');
  await expect(globe(page)).toHaveAttribute('data-shown', long);
  await expect.poll(async () => (await keptIn(page))?.words).toEqual({ address: long });

  await page.keyboard.type('6');
  // the next house never comes, so only the sheet could write to the address bar
  await page.route('**/api/eelvaade/**', () => undefined);
  await page.evaluate((hash) => { location.hash = hash; }, NOWHERE);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.waitForTimeout(700);
  expect(await page.evaluate(() => location.hash)).toBe(NOWHERE);
});

/** The Mamma factory, made by hand, at the place of the invented house. */
const byHand = (hand: string) => toLink({ code: '', x: 500250, y: 6500250, color: '#a8483a', facts: null, changes: NO_CHANGES, hand, words: { address: 'Männi tee 7', sign: 'Mamma tehas' } }, paints);

test('a building made by hand opens without the state, cannot be put right, and is sent on with other words', async ({ page }) => {
  await open(page, 'down', byHand('mamma'));
  await page.route('**/api/eelvaade/**', (r) => r.abort());
  await expect(globe(page)).toHaveAttribute('data-shown', 'Mamma tehas');
  await reveal(page);
  await expect(page.getByText('See hoone on päriselt olemas.')).toBeVisible();
  await expect(button(page, 'Muuda')).toBeHidden();
  await button(page, 'Mis siin on päris?').click();
  await expect(page.getByText('Selle hoone tegime käsitsi foto järgi.')).toBeVisible();
  await expect(page.getByText('Uks, aknad ja värvid on meie pakutud või käsitsi valitud.')).toBeHidden();
  // the register is down, and what the map would say is not said of our shape
  await expect(page.getByText('Ehitisregister praegu ei vasta.')).toBeVisible();
  await expect(page.getByText('Puud kõrguskaardil')).toBeHidden();
  await page.keyboard.press('Escape');
  // the name stays in the address bar, also over a reload
  await page.reload();
  await expect(globe(page)).toHaveAttribute('data-shown', 'Mamma tehas');
  expect((await keptIn(page))?.hand).toBe('mamma');

  await button(page, 'Jaga').click();
  await page.getByLabel('Kellelt?').fill('Vanaisa');
  await page.keyboard.press('Escape');
  await expect(button(page, 'Muuda')).toBeHidden();
  await page.locator('[data-open="sign"]').press('Enter');
  await page.keyboard.type('Meie tehas');
  await page.keyboard.press('Enter');
  await expect.poll(async () => { const { hand, words } = (await keptIn(page)) ?? {}; return { hand, words }; })
    .toEqual({ hand: 'mamma', words: { address: 'Männi tee 7', sign: 'Meie tehas', from: 'Vanaisa' } });
  // and who gets it sees that
  await open(page, 'down', await page.evaluate(() => location.hash), true);
  await expect(page.getByText('Vanaisa')).toBeVisible();
  await reveal(page);
  await expect(globe(page)).toHaveAttribute('data-shown', 'Meie tehas');
  await expect(page.getByText('See hoone on päriselt olemas.')).toBeVisible();
});

test('a chip made by hand is not called a building', async ({ page }) => {
  await open(page, 'down');
  await page.route('**/api/maja/mamma', (r) => r.fulfill({ json: { ...blueprint, ehr: undefined, what: 'chip' } }));
  await page.goto(`/${byHand('mamma')}`);
  await reveal(page);
  await expect(page.getByText('See žetoon on päriselt olemas.')).toBeVisible();
  await button(page, 'Mis siin on päris?').click();
  await expect(page.getByText('Selle žetooni tegime päris žetooni järgi, mis tuli 3D-printerist.')).toBeVisible();
  await expect(page.getByText('Selle hoone tegime käsitsi foto järgi.')).toBeHidden();
});

test('a building made by hand that does not come is asked for again, gives way to an ordinary house, and has no other stand in for it', async ({ page }) => {
  let refused = 1;
  await open(page);
  await page.route('**/api/maja/*', (r) => (refused-- > 0 ? r.fulfill({ status: 503 }) : r.fallback()));
  await page.goto(`/${byHand('mamma')}`);
  await expect(globe(page)).toHaveAttribute('data-shown', 'Mamma tehas');
  await reveal(page);
  await page.route('https://livekluster.ehr.ee/**', (r) => r.fulfill({ json: record, headers: { 'access-control-allow-origin': '*' } }));
  await button(page, 'Mis siin on päris?').click();
  await expect(page.locator('[data-fact="year"]')).toHaveText('1938');
  await page.keyboard.press('Escape');
  await button(page, 'Jaga').click();
  await page.keyboard.press('Escape');
  // from there to another address, and an ordinary house can be put right again
  await button(page, 'Teine maja').click();
  await page.getByRole('combobox', { name: 'Aadress' }).fill('Männi tee 7');
  await page.getByRole('option').click();
  await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7');
  await expect(button(page, 'Muuda')).toBeVisible();
  expect((await keptIn(page))?.hand).toBeUndefined();

  refused = Infinity;
  await page.goto('about:blank');
  await page.goto(`/${byHand('mamma')}`);
  await expect(page.getByText('Maja andmeid ei saa praegu kätte.')).toBeVisible();
  await expect(globe(page)).not.toHaveAttribute('data-shown');
});

test('a building made by hand that is not in the store is the ordinary house, and its name stays in the link', async ({ page }) => {
  await open(page, 'ok', byHand('later'));
  await reveal(page);
  expect((await keptIn(page))?.hand).toBe('later');
  await page.reload();
  await reveal(page);
  expect((await keptIn(page))?.hand).toBe('later');
  // but not once that house is put right: its changes are what is sent from then on
  await button(page, 'Muuda').click();
  expect((await keptIn(page))?.hand).toBe('later');
  await button(page, 'Kollane').click();
  await expect.poll(async () => (await keptIn(page))?.hand).toBeUndefined();
});

test('"Back" from the first house brings the empty globe, and the house is there again by "Forward" and on the shelf', async ({ page }) => {
  await open(page);
  await home(page);
  await expect(button(page, 'Jaga')).toBeVisible();
  const own = await hashOf(page);
  await page.goBack();
  await expect(button(page, 'Kirjuta oma aadress')).toBeVisible();
  await expect(button(page, 'Sinu lumekuulid')).toBeVisible();
  expect(await hashOf(page)).toBe('');
  await page.goForward();
  await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7');
  await expect(button(page, 'Jaga')).toBeVisible();
  expect(await hashOf(page)).toBe(own);
});

test('"Back" to the empty globe also stops a house on its way, and without a network the house stays', async ({ page }) => {
  await open(page);
  await home(page);
  await expect(button(page, 'Jaga')).toBeVisible();
  const own = await hashOf(page);
  await page.route('**/*', (r) => (r.request().method() === 'HEAD' ? r.abort() : r.fallback()));
  await page.goBack();
  await expect(said(page)).toHaveText(/ei saa praegu kätte/);
  await expect(button(page, 'Jaga')).toBeVisible();
  expect(await hashOf(page)).toBe(own);
  await page.unrouteAll();
  await open(page, 'ok', '', true);
  await home(page);
  await expect(button(page, 'Jaga')).toBeVisible();
  await page.goBack();
  await expect(button(page, 'Kirjuta oma aadress')).toBeVisible();
  let go = () => {};
  const held = new Promise<void>((done) => { go = done; });
  await page.route(HERE, async (r) => { await held; await r.fallback(); });
  await page.goForward();
  await expect(page.locator('main')).toHaveAttribute('data-state', 'busy');
  await page.goBack();
  await expect(button(page, 'Kirjuta oma aadress')).toBeVisible();
  go();
  await settled(page);
  await expect(button(page, 'Kirjuta oma aadress')).toBeVisible();
  expect(await hashOf(page)).toBe('');
});

/** The browser tells of an open or a closed dialog a moment later. */
const noticed = (page: Page) => page.waitForTimeout(100);

test('"Back" puts the panel away, and the house and its link stay as they were put right', async ({ page }) => {
  await open(page);
  await home(page);
  await putRight(page);
  await button(page, 'Punane').click();
  const red = await hashOf(page);
  await page.goBack();
  await expect(button(page, 'Valmis')).toBeHidden();
  await expect(button(page, 'Jaga')).toBeVisible();
  await settled(page);
  expect(await hashOf(page)).toBe(red);
  // and the same when it was closed by its own button: the next step is the one before the house
  await putRight(page);
  await button(page, 'Kollane').click();
  const yellow = await hashOf(page);
  await button(page, 'Valmis').click();
  await page.goBack();
  await expect(button(page, 'Kirjuta oma aadress')).toBeVisible();
  expect(await hashOf(page)).toBe('');
  await page.goForward();
  await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7');
  await expect(button(page, 'Jaga')).toBeVisible();
  expect(await hashOf(page)).toBe(yellow);
});

test('"Back" closes the box of what is real here, the sharing and the picture, and the house stays', async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(navigator, 'share', { value: undefined }); });
  await open(page);
  await home(page);
  const link = await hashOf(page);
  const closes = async (which: string, opened: () => Promise<void>) => {
    await opened();
    const dialog = page.locator(`[data-dialog="${which}"]`);
    await expect(dialog).toHaveAttribute('open');
    await noticed(page);
    await page.goBack();
    await expect(dialog).not.toHaveAttribute('open');
    await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7');
    expect(await hashOf(page)).toBe(link);
  };
  await closes('about', () => about(page));
  await closes('share', () => button(page, 'Jaga').click());
  // the page opens this one by itself, where a browser does not take the picture
  await closes('keep', () => page.evaluate(() => { document.querySelector<HTMLDialogElement>('[data-dialog="keep"]')?.showModal(); }));
});

test('"Back" puts the panel away from a sent house that became theirs, and the next one brings what was sent', async ({ page }) => {
  await open(page, 'ok', LETTER);
  await reveal(page);
  await putRight(page);
  await button(page, 'Kollane').click();
  const yellow = await hashOf(page);
  expect(yellow).not.toBe(LETTER);
  await page.goBack();
  await expect(button(page, 'Valmis')).toBeHidden();
  await settled(page);
  expect(await hashOf(page)).toBe(yellow);
  await page.goBack();
  await expect.poll(() => hashOf(page)).toBe(LETTER);
  await expect(page.getByText('Tere, vanaema!')).toBeVisible();
});

test('a sent globe keeps its snow over a reload, also when a dialog was closed while the house was on its way', async ({ page }) => {
  await page.route('**/api/eelvaade/**', async (r) => {
    await new Promise((done) => setTimeout(done, 3000));
    await r.fallback().catch(() => { /* the page was loaded again */ });
  });
  await open(page, 'ok', LETTER);
  await page.locator('[data-open="about"]').first().press('Enter');
  await expect(page.locator('dialog[open]')).toHaveCount(1);
  await noticed(page);
  await page.keyboard.press('Escape');
  await noticed(page);
  expect(await page.evaluate(() => Object.keys(history.state as object))).toEqual(['kheLayers']);
  await page.reload();
  await reveal(page);
  await expect(page.getByText('Tere, vanaema!')).toBeVisible();
});

test('"Back" closes a dialog, and a name written in it stays', async ({ page }) => {
  await open(page);
  await button(page, 'Kirjuta oma aadress').click();
  await noticed(page);
  await page.goBack();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(button(page, 'Kirjuta oma aadress')).toBeVisible();
  await home(page);
  for (const name of ['Meie kodu', 'Vana kodu']) {
    await page.locator('[data-open="sign"]').press('Enter');
    await page.locator('[data-sign]').fill(name);
    if (name === 'Vana kodu') await page.waitForTimeout(600);
    else await noticed(page);
    await page.goBack();
    await expect(page.locator('dialog[open]')).toHaveCount(0);
    await settled(page);
    await expect(globe(page)).toHaveAttribute('data-shown', name);
    expect((await keptIn(page))?.words?.sign).toBe(name);
  }
});

test('a dialog in the other language is closed by "Back" also when one was closed before the switch', async ({ page }) => {
  await open(page);
  await home(page);
  await page.locator('[data-open="sign"]').press('Enter');
  await noticed(page);
  await page.keyboard.press('Escape');
  await noticed(page);
  await page.getByRole('link', { name: 'In English' }).click();
  await expect(button(page, 'Share')).toBeVisible();
  const here = page.url();
  await page.locator('[data-open="sign"]').press('Enter');
  await noticed(page);
  await page.goBack();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  expect(page.url()).toBe(here);
});

test('Esc puts the panel away, and the house stays as it was put right', async ({ page }) => {
  await open(page);
  await home(page);
  await putRight(page);
  await button(page, 'Punane').click();
  const red = await hashOf(page);
  await page.keyboard.press('Escape');
  await expect(button(page, 'Valmis')).toBeHidden();
  await expect(button(page, 'Jaga')).toBeVisible();
  expect(await hashOf(page)).toBe(red);
  // and once more after it was closed by its own button
  await putRight(page);
  await button(page, 'Valmis').click();
  await putRight(page);
  await page.keyboard.press('Escape');
  await expect(button(page, 'Jaga')).toBeVisible();
});

test('a sent globe is not lost by looking at how it is put right, and "Back" brings it again from what came in its place', async ({ page }) => {
  await open(page, 'ok', LETTER);
  await reveal(page);
  const mari = page.getByText('Mari', { exact: true });
  await button(page, 'Muuda').click();
  await expect(mari).toBeHidden();
  // nor by a tap on what it has already
  await button(page, 'Punane').click();
  await button(page, 'Uksed').click();
  await button(page, 'Valmis').click();
  await expect(mari).toBeVisible();
  await expect(button(page, 'Pane oma maja lumekuuli')).toBeVisible();
  expect(await hashOf(page)).toBe(LETTER);

  await button(page, 'Muuda').click();
  await button(page, 'Seinad').click();
  await button(page, 'Kollane').click();
  await button(page, 'Valmis').click();
  await expect(mari).toBeHidden();
  await button(page, 'Saada vastu').click();
  await expect(page.getByRole('heading', { name: 'Saada vastu' })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.goBack();
  await expect(mari).toBeVisible();
  await expect(button(page, 'Pane oma maja lumekuuli')).toBeVisible();
  expect(await hashOf(page)).toBe(LETTER);

  await button(page, 'Pane oma maja lumekuuli').click();
  await page.getByRole('combobox', { name: 'Aadress' }).fill('Männi tee 7');
  await page.getByRole('option').click();
  await expect(button(page, 'Jaga')).toBeVisible();
  await expect(mari).toBeHidden();
  // one that does not come just now can be gone back to later
  const own = await hashOf(page);
  const down = (r: Route) => r.abort();
  await page.route('**/api/eelvaade/**', down);
  await page.goBack();
  await expect(said(page)).toHaveText(/ei saa praegu kätte/);
  await expect(button(page, 'Jaga')).toBeVisible();
  expect(await hashOf(page)).toBe(own);
  await page.unroute('**/api/eelvaade/**', down);
  await page.goBack();
  await expect(button(page, 'Pane oma maja lumekuuli')).toBeVisible();
  await expect(mari).toBeVisible();
  // one that never comes does not hold "Back" for good
  await page.goForward();
  await expect(button(page, 'Jaga')).toBeVisible();
  await page.route('**/api/eelvaade/**', down);
  const steps = await page.evaluate(() => history.length);
  for (let i = 0; i < 2; i++) {
    await page.goBack();
    await expect(said(page)).toHaveText(/ei saa praegu kätte/);
    await expect.poll(() => hashOf(page)).toBe(own);
    await page.evaluate(() => { document.querySelector('[data-status]')?.replaceChildren(); });
  }
  expect(await page.evaluate(() => history.length)).toBe(steps);
  await page.unroute('**/api/eelvaade/**', down);
  await page.evaluate((hash) => { location.hash = hash; }, LETTER);
  await reveal(page);
  await expect(mari).toBeVisible();
  expect(await hashOf(page)).toBe(LETTER);
});

test('"Back" brings a sent globe also when its link is the same as that of what was made of it', async ({ page }) => {
  await open(page, 'down', byHand('mamma'));
  await reveal(page);
  await button(page, 'Jaga').click();
  await page.keyboard.press('Escape');
  await expect(button(page, 'Teine maja')).toBeVisible();
  expect(await hashOf(page)).toBe(byHand('mamma'));
  await page.goBack();
  await expect(button(page, 'Pane oma maja lumekuuli')).toBeVisible();
  await page.goForward();
  await expect(button(page, 'Teine maja')).toBeVisible();
  // also when it is gone on from before it came
  await page.route('**/api/maja/*', async (r) => { await new Promise((done) => { setTimeout(done, 1000); }); await r.fallback(); });
  await page.goBack();
  await expect(page.locator('main')).toHaveAttribute('data-state', 'busy');
  await page.goForward();
  await expect(button(page, 'Teine maja')).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(button(page, 'Teine maja')).toBeVisible();
  expect(await page.evaluate(() => (history.state as { mine: boolean }).mine)).toBe(true);
});

test('a touch on the door of a sent house says that it is right, and that is still known when the panel is opened again @phone', async ({ page }) => {
  await open(page, 'ok', LINK);
  await reveal(page);
  await putRight(page);
  await button(page, 'Uksed').click();
  const first = page.getByText('Puuduta seina seal, kus uks päriselt on.');
  await expect(first).toBeVisible();
  const box = await globe(page).boundingBox();
  if (!box) throw new Error('no globe');
  for (let i = 0; i < 12 && (await first.isVisible()); i++) await page.mouse.click(box.x + box.width * (0.42 + 0.01 * i), box.y + box.height * 0.62);
  const known = page.getByText('Puuduta seina ja sinna tuleb uus uks.');
  await expect(known).toBeVisible();
  await button(page, 'Valmis').click();
  await expect(button(page, 'Pane oma maja lumekuuli')).toBeVisible();
  await putRight(page);
  await button(page, 'Uksed').click();
  await expect(known).toBeVisible();
  // the version before said so of every sent door
  await page.evaluate(() => { history.replaceState({ ...(history.state as object), placed: true, sure: undefined }, ''); });
  await page.reload();
  await expect(button(page, 'Pane oma maja lumekuuli')).toBeVisible();
  await putRight(page);
  await button(page, 'Uksed').click();
  await expect(first).toBeVisible();
});

test('what is written after the link was copied takes back that it is', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await open(page);
  await home(page);
  await button(page, 'Jaga').click();
  await button(page, 'Kopeeri link').click();
  await expect(page.getByText(/Link on kopeeritud/)).toBeVisible();
  await page.getByLabel('Kellelt?').fill('Mari');
  await expect(page.getByText(/Link on kopeeritud/)).toHaveCount(0);
});

test('the link is copied also where the new clipboard is shut', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.addInitScript(() => { navigator.clipboard.writeText = () => Promise.reject(new DOMException('', 'NotAllowedError')); });
  await open(page);
  await home(page);
  await button(page, 'Jaga').click();
  await button(page, 'Kopeeri link').click();
  await expect(page.getByText('Link on kopeeritud. Kleebi see sõnumisse.')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(await page.evaluate(() => location.href));
});

test('a page that was left open loads the new one when it is seen again, with its house', async ({ page }) => {
  await open(page);
  await home(page);
  const link = await page.evaluate(() => location.hash);
  await page.evaluate(() => { Object.assign(window, { old: true }); });
  // the site has a newer page by then
  await page.route((url) => url.pathname === '/', async (r) => {
    if (r.request().resourceType() !== 'fetch') return r.fallback();
    const now = await r.fetch();
    return r.fulfill({ response: now, body: (await now.text()).replace(/(\/assets\/lumekuul-)[^".]+\.js/, '$1new.js') });
  });
  const seen = (hidden: boolean, later: number) => page.evaluate(([is, ms]) => {
    const at = Date.now() + ms;
    Date.now = () => at;
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => is });
    document.dispatchEvent(new Event('visibilitychange'));
  }, [hidden, later] as const);
  await seen(true, 0);
  await seen(false, 11 * 60_000);
  await expect.poll(() => page.evaluate(() => 'old' in window).catch(() => true)).toBe(false);
  await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7');
  await expect(button(page, 'Muuda')).toBeVisible();
  expect(await page.evaluate(() => location.hash)).toBe(link);
});

test('a house chosen here gets quiet colours of its own, which its link keeps, and one that was sent keeps what it had @phone', async ({ page }) => {
  await open(page);
  await home(page);
  const own = ownColours('199900001', NO_FACTS);
  await expect.poll(async () => (await keptIn(page))?.color).toBe(own.color);
  expect((await keptIn(page))?.changes.style.paint).toBe(own.paint);
  await open(page, 'ok', LINK, true);
  await reveal(page);
  const sent = await keptIn(page);
  expect([sent?.color, sent?.changes.style.paint]).toEqual(['#a8483a', null]);
});

/** A house with a second door and words, as it is sent back. */
const DOORS = toLink({
  code: '', x: 500250, y: 6500250, color: '#a8483a', facts: NO_FACTS,
  changes: { ...NO_CHANGES, door: { x: -2, y: 0, z: 4, nx: 0, nz: 1 }, doors: [{ x: 2, y: 0, z: 4, nx: 0, nz: 1, kind: 2, paint: 2 }] }, words: { address: 'Männi tee 7', from: 'Mari' },
}, paints);
const hashOf = (page: Page) => page.evaluate(() => location.hash);
const copied = async (page: Page) => new URL(await page.evaluate(() => navigator.clipboard.readText())).hash;

test('a globe is sent by a short link, which opens it elsewhere as it was and stays short until it is put right', async ({ page, browser }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  withStore.add(page);
  await open(page, 'ok', DOORS);
  await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7');
  await reveal(page);
  await button(page, 'Muuda').click();
  await button(page, 'Kollane').click();
  await button(page, 'Valmis').click();
  await button(page, 'Saada vastu').click();
  await page.getByLabel('Kellelt?').fill('Vanaema');
  const stored = page.waitForResponse((r) => r.url().includes('/api/l/') && (r.request().postDataBuffer()?.length ?? 0) > 0 && r.ok());
  await page.getByLabel('Paar sõna kaasa').fill('Aitäh!');
  await stored;
  // what was typed has rested, and its own link is there
  await page.waitForTimeout(1500);
  await button(page, 'Kopeeri link').click();
  await expect(page.getByText('Link on kopeeritud. Kleebi see sõnumisse.')).toBeVisible();
  const short = await copied(page);
  expect(short).toMatch(/^#1-[0-9A-Za-z]{22}$/);
  // the maker's own page does not lean on the server
  const long = await hashOf(page);
  expect(fromLink(long, paints)).toMatchObject({ color: '#ecc27a', words: { from: 'Vanaema', words: 'Aitäh!' } });
  await page.goto('about:blank');

  const context = await browser.newContext();
  const other = await context.newPage();
  withStore.add(other);
  // a chat has taken the words after the link for a part of it
  await open(other, 'ok', `${short}%20Vaata%20seda`);
  await expect(other.getByText('„Aitäh!“')).toBeVisible();
  await expect(other.getByText('Vanaema', { exact: true })).toBeVisible();
  await expect(globe(other)).toHaveAttribute('data-shown', 'Männi tee 7');
  await reveal(other);
  expect(await hashOf(other)).toBe(short);
  await other.reload();
  await expect(other.locator('main')).toHaveAttribute('data-state', 'visit');
  expect(await hashOf(other)).toBe(short);
  // one that does not open leaves the address of the house that is there
  await other.evaluate(() => { location.hash = '#1-katki'; });
  await expect(said(other)).toHaveText(/poolik/);
  expect(await hashOf(other)).toBe(short);
  await button(other, 'Muuda').click();
  expect(await hashOf(other)).toBe(short);
  await button(other, 'Punane').click();
  const back = await keptIn(other);
  expect(back).toMatchObject({ color: '#a8483a', changes: { doors: [{ kind: 2, paint: 2 }] } });
  await context.close();
});

test('the long link is sent at once when the short one is not there', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await open(page);
  await home(page);
  // no answer yet
  await page.route('**/api/l/*', () => undefined);
  await button(page, 'Jaga').click();
  await button(page, 'Kopeeri link').click();
  await expect(page.getByText(/Link on kopeeritud/)).toBeVisible();
  expect(await copied(page)).toBe(await hashOf(page));
  expect((await keptIn(page))?.words?.address).toBe('Männi tee 7');
});

test('a short link waits for what it opens with a card that says no more than it knows, and an early tap is remembered', async ({ page }) => {
  const { short, data } = await lock(LETTER);
  let release = () => {};
  const held = new Promise<void>((done) => { release = done; });
  await open(page);
  await page.route('**/api/l/*', async (r) => {
    await held;
    await r.fulfill({ body: Buffer.from(data), contentType: 'application/octet-stream' });
  });
  withStore.add(page);
  await open(page, 'ok', `#${short}`, true);
  await expect(page.getByText('Sulle saadeti lumekuul')).toBeVisible();
  await expect(page.locator('main')).toHaveAttribute('data-state', 'sent');
  await expect(page.locator('[data-words]')).toHaveText('');
  await button(page, 'Raputa').click();
  await expect(said(page)).toHaveText('Maja on veel teel.');
  release();
  await expect(page.getByText('„Tere, vanaema!“')).toBeVisible();
  await expect(page.locator('main')).toHaveAttribute('data-state', 'visit', { timeout: 6000 });
  expect(await hashOf(page)).toBe(`#${short}`);
});

test('a short link that is cut or no longer kept says so, and one that the server is silent about is asked for again', async ({ page }) => {
  const { short, data } = await lock(LETTER);
  expect(await unlock(short, data)).toBe(LETTER);
  withStore.add(page);
  await open(page);
  for (const lost of [`#${short.slice(0, 12)}`, `#${short}`]) {
    await open(page, 'ok', lost, true);
    await expect(said(page), lost).toHaveText(/poolik/);
    await expect(button(page, 'Kirjuta oma aadress')).toBeVisible();
    await expect(page.getByText('Sulle saadeti lumekuul')).toBeHidden();
  }
  let down = Infinity;
  await page.route('**/api/l/*', (r) => (down-- > 0 ? r.abort() : r.fulfill({ body: Buffer.from(data), contentType: 'application/octet-stream' })));
  await open(page, 'ok', `%23${short}`, true);
  await expect(said(page)).toHaveText(/ei saa praegu kätte/);
  expect(bare(await hashOf(page))).toBe(short);
  down = 0;
  await page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); });
  await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7');
  await expect(page.getByText('„Tere, vanaema!“')).toBeVisible();
});

test('a globe that is asked for while a short link is opened takes its place', async ({ page }) => {
  const { short, data } = await lock(LETTER);
  let release = () => {};
  const held = new Promise<void>((done) => { release = done; });
  await open(page);
  await page.route('**/api/l/*', async (r) => {
    await held;
    await r.fulfill({ body: Buffer.from(data), contentType: 'application/octet-stream' }).catch(() => undefined);
  });
  await page.evaluate((hash) => { location.hash = hash; }, `#${short}`);
  await expect(page.locator('main')).toHaveAttribute('data-state', 'sent');
  await page.evaluate((hash) => { location.hash = hash; }, LINK);
  release();
  await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7');
  await expect(page.getByText('„Tere, vanaema!“')).toBeHidden();
  expect(await hashOf(page)).toBe(LINK);
});

test('a link that is not ours opens the empty globe', async ({ page }) => {
  await open(page, 'ok', '#m=1.2.3&n=%3Cb%3E&v=000000');
  await expect(button(page, 'Kirjuta oma aadress')).toBeVisible();
  await expect(globe(page).locator('canvas')).toBeVisible();
  await expect(globe(page)).not.toHaveAttribute('data-shown');
  await expect(said(page)).toHaveText(/poolik/);
});

test('a sent house stays under the snow, with its sender\'s words, until it is shaken, and can be put right and sent back', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  const sent = toLink({ code: '', x: 500250, y: 6500250, color: '#a8483a', facts: NO_FACTS, changes: NO_CHANGES, words: { address: 'Männi tee 7', from: 'Mari', words: 'Tere, <b>vanaema</b>!' } }, paints);
  // by the page, since a slow machine asks it too late from outside
  await page.addInitScript(() => {
    const watch = new MutationObserver(() => {
      if (!document.querySelector('[data-shown]') || document.querySelector('main')?.dataset.state !== 'sent') return;
      watch.disconnect();
      // a slow phone stands still while it draws the house for the first time, for longer than a shake has to wait
      requestAnimationFrame(() => {
        const until = performance.now() + 1700;
        while (performance.now() < until);
      });
      setTimeout(() => {
        window.dispatchEvent(new DeviceMotionEvent('devicemotion', { acceleration: { x: 18, y: 0, z: 0 } }));
        document.documentElement.dataset.moved = document.querySelector('main')?.dataset.state;
      }, 200);
    });
    watch.observe(document, { subtree: true, attributes: true, attributeFilter: ['data-shown'] });
  });
  await open(page, 'ok', sent);
  // the hand that opens the link moves the phone, as the page does here itself: that is not yet a shake
  await expect(page.locator('html')).toHaveAttribute('data-moved', 'sent');
  // a phone may throw the page away and load it again before anybody has shaken it
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-moved', 'sent');
  await expect(page.getByText('Tere, <b>vanaema</b>!')).toBeVisible();
  await expect(page.getByText('Mari', { exact: true })).toBeVisible();
  await expect(button(page, 'Kirjuta oma aadress')).toBeHidden();
  await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7');
  const shake = () => page.evaluate(() => window.dispatchEvent(new DeviceMotionEvent('devicemotion', { acceleration: { x: 18, y: 0, z: 0 } })));
  await page.waitForTimeout(1600);
  await shake();
  await expect(said(page)).toHaveText('See maja on päriselt olemas.');
  // opened again it is there at once
  await page.reload();
  await expect(page.locator('main')).toHaveAttribute('data-state', 'visit');
  await button(page, 'Muuda').click();
  await button(page, 'Kollane').click();
  await button(page, 'Valmis').click();
  await expect(page.getByText('Mari', { exact: true })).toBeHidden();
  await button(page, 'Saada vastu').click();
  await page.getByLabel('Kellelt?').fill('Vanaema');
  await page.getByLabel('Paar sõna kaasa').fill('Aitäh!');
  // no sheet to send it by here: it says from the start that it only copies
  await expect(button(page, 'Saada link')).toHaveCount(0);
  await button(page, 'Kopeeri link').click();
  await expect(page.getByText('Link on kopeeritud. Kleebi see sõnumisse.')).toBeVisible();
  await expect(button(page, 'Kopeeri link')).toBeVisible();
  const back = fromLink(new URL(await page.evaluate(() => navigator.clipboard.readText())).hash, paints);
  expect(back).toMatchObject({ color: '#ecc27a', words: { address: 'Männi tee 7', from: 'Vanaema', words: 'Aitäh!' } });
});

test.describe('in Messenger, which takes a shaken phone for a fault to report', () => {
  test.use({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/MessengerForiOS;FBAV/540.0.0.0]' });
  test('a sent house comes out by a tap on the globe, and the phone is not asked for its movement', async ({ page }) => {
    await page.addInitScript(() => {
      Object.assign(window, { asked: 0 });
      Object.assign(DeviceMotionEvent, { requestPermission: () => { (window as unknown as { asked: number }).asked++; return Promise.resolve('granted'); } });
    });
    await open(page, 'ok', LINK);
    await expect(said(page)).toHaveText('Puuduta kuuli, siis näed, mis lume all on.');
    await expect(globe(page)).toHaveAttribute('data-shown', /./);
    await page.evaluate(() => window.dispatchEvent(new DeviceMotionEvent('devicemotion', { acceleration: { x: 18, y: 0, z: 0 } })));
    await expect(globe(page)).not.toHaveAttribute('data-shaken');
    await globe(page).click();
    await expect(said(page)).toHaveText('See maja on päriselt olemas.');
    expect(await page.evaluate(() => (window as unknown as { asked: number }).asked)).toBe(0);
  });
  test('a tap before the globe is there is remembered', async ({ page }) => {
    let release = () => {};
    const held = new Promise<void>((done) => { release = done; });
    await page.route('**/assets/scene-*.js', async (r) => {
      await held;
      await r.fallback();
    });
    await open(page, 'ok', LINK);
    await expect(said(page)).toHaveText('Puuduta kuuli, siis näed, mis lume all on.');
    await expect(page.locator('[data-globe] canvas')).toHaveCount(0);
    await globe(page).click();
    release();
    // a slow machine takes its time to draw the first one
    await expect(page.locator('[data-globe] canvas')).toHaveCount(1);
    await expect(said(page)).toHaveText('See maja on päriselt olemas.', { timeout: 6000 });
  });
});

test('a sent house comes out by itself when nobody shakes it, and at once when it was shaken too early', async ({ page }) => {
  let release = () => {};
  let held = new Promise<void>((done) => { release = done; });
  await open(page, 'ok', LINK);
  await expect(page.locator('main')).toHaveAttribute('data-state', 'visit');
  await page.route(HERE, async (r) => {
    await held;
    await r.fallback();
  });
  await open(page, 'ok', LINK, true);
  await button(page, 'Raputa').click();
  await expect(page.locator('main')).toHaveAttribute('data-state', 'sent');
  release();
  await expect(page.locator('main')).toHaveAttribute('data-state', 'visit', { timeout: 5000 });
  held = Promise.resolve();
});

test('pressing "Raputa" twice in a row shakes the globe twice, and does not land in the panel', async ({ page }) => {
  await open(page, 'ok', LETTER);
  await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7');
  const box = await button(page, 'Raputa').boundingBox();
  if (!box) throw new Error('no button');
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2, { delay: 60 });
  await expect(globe(page)).toHaveAttribute('data-shaken', '2');
  await expect(page.locator('main')).toHaveAttribute('data-state', 'visit');
});

test('who presses "Raputa" just as the house comes out by itself shakes the globe, and does not land in the panel', async ({ page }) => {
  await open(page, 'ok', LETTER);
  await expect(page.locator('main')).toHaveAttribute('data-state', 'sent');
  const box = await button(page, 'Raputa').boundingBox();
  if (!box) throw new Error('no button');
  // by the page, at once: from outside the tap would come too late
  const under = await page.evaluate(([x, y]) => new Promise<string>((done) => {
    const main = document.querySelector('main');
    new MutationObserver((_, watch) => {
      if (main?.dataset.state !== 'visit') return;
      watch.disconnect();
      requestAnimationFrame(() => {
        const hit = document.elementFromPoint(x, y)?.closest('button');
        hit?.click();
        done(hit?.textContent ?? '');
      });
    }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['data-state'] });
  }), [box.x + box.width / 2, box.y + box.height / 2] as const);
  expect(under).toBe('Muuda');
  await expect(globe(page)).toHaveAttribute('data-shaken', '1');
  await expect(page.locator('main')).toHaveAttribute('data-state', 'visit');
  // a moment later the button is itself again
  await page.waitForTimeout(1000);
  await button(page, 'Muuda').click();
  await expect(page.locator('main')).toHaveAttribute('data-state', 'edit');
});

test('the whole globe is there with the page itself, before its sharp picture and its scripts', async ({ page, request }) => {
  let come = () => {};
  const coming = new Promise<void>((done) => { come = done; });
  await page.route('**/ootab.webp', async (r) => { await coming; await r.fallback(); });
  await page.route('**/assets/*.js', () => undefined);
  await page.goto(`/${LINK}`, { waitUntil: 'commit' });
  const [small, sharp] = [page.locator('.still img').first(), page.locator('.still .sharp')];
  await expect.poll(() => small.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await expect(small).toHaveCSS('opacity', '1');
  await expect(sharp).toHaveCSS('opacity', '0');
  expect(await small.boundingBox()).toEqual(await sharp.boundingBox());
  // and gives way to it: the soft edges of both would add up
  come();
  await expect(sharp).toHaveCSS('opacity', '1');
  await expect(small).toHaveCSS('opacity', '0');
  // what a server sends before it waits for the first answer is about 14 KB
  expect(gzipSync(await (await request.get('/')).body()).length).toBeLessThan(14_000);
});

test('a wait that is long says that the network is slow', async ({ page }) => {
  await open(page);
  await page.route('**/api/eelvaade/**', () => undefined);
  // written down as they come: a busy machine may look only after the first has gone
  await said(page).evaluate((el) => {
    new MutationObserver(() => { el.dataset.all = `${el.dataset.all ?? ''} ${el.textContent}`; }).observe(el, { childList: true, characterData: true, subtree: true });
  });
  await page.evaluate((hash) => { location.hash = hash; }, LINK);
  await expect(said(page)).toHaveAttribute('data-all', /lume all on.*aeglane/s);
});

test('an address with several buildings shows its largest home, and the others by a tap', async ({ page }) => {
  await open(page);
  await page.route(HERE, (r) => r.fulfill({ json: { buildings: [
    house({ etak: '2', ehr: '199900002', ads: 'ME99900002', x: 500264, y: 6500252, size: [5, 3, 4] }), house({ ehr: '199900001', ads: 'EE99900001', x: 500250, y: 6500250 }),
  ] } }));
  await home(page);
  const x = async () => (await keptIn(page))?.x;
  expect(await x()).toBe(500250);
  // a plate that is written does not say that the building is the right one, and goes along to the next
  await page.locator('[data-open="sign"]').press('Enter');
  await page.keyboard.type('Vanaema juures');
  await page.keyboard.press('Enter');
  await button(page, 'Vale maja?').click();
  await expect.poll(x).toBe(500264);
  await expect(globe(page)).toHaveAttribute('data-shown', 'Vanaema juures');
  expect((await keptIn(page))?.words).toEqual({ address: 'Männi tee 7', sign: 'Vanaema juures' });
  await expect(button(page, 'Vale maja?')).toBeVisible();
  await button(page, 'Vale maja?').click();
  await expect.poll(x).toBe(500250);
  // the wrong one is not kept, and the right one is asked about like the first
  expect(await page.evaluate(() => (JSON.parse(localStorage.getItem('kuulid') ?? '[]') as { house: string }[]).length)).toBe(1);
  await expect(page.getByText('Mis värvi on maja?')).toBeVisible();
  // there is no room for both under the plate
  await expect(button(page, 'Vale maja?')).toBeHidden();
  // who puts it right has the right one
  await putRight(page);
  await button(page, 'Punane').click();
  await button(page, 'Valmis').click();
  await expect(button(page, 'Vale maja?')).toHaveCount(0);
});

test('the movement permission is asked in the tap that chooses a house, and a refusal leaves the button working', async ({ page }) => {
  await page.addInitScript(() => {
    Object.assign(window, { asked: 0 });
    Object.assign(DeviceMotionEvent, { requestPermission: () => {
      Object.assign(window, { asked: (window as unknown as { asked: number }).asked + 1 });
      return Promise.resolve('denied');
    } });
  });
  await open(page);
  const asked = () => page.evaluate(() => (window as unknown as { asked: number }).asked);
  expect(await asked()).toBe(0);
  await home(page);
  expect(await asked()).toBe(1);
  await button(page, 'Raputa').click();
  await button(page, 'Raputa').click();
  await expect(globe(page)).toHaveAttribute('data-shaken', '2');
  expect(await asked()).toBe(1);

  // who got a link has chosen nothing: the first shake asks
  const hash = new URL(page.url()).hash;
  await page.evaluate(() => { history.replaceState(null, '', location.href); });
  await open(page, 'ok', hash, true);
  await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7');
  expect(await asked()).toBe(0);
  await reveal(page);
  expect(await asked()).toBe(1);
});

test('a phone that moves from the start says so once the house is there, and one tap ends the search', async ({ page }) => {
  await open(page);
  await expect(globe(page).locator('canvas')).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new DeviceMotionEvent('devicemotion', { acceleration: { x: 3, y: 0, z: 0 } })));
  // Enter before the list has had time to come
  await type(page, 'Männi tee 7');
  await page.getByRole('combobox', { name: 'Aadress' }).press('Enter');
  await expect(said(page)).toHaveText('Raputa telefoni.');
  await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7');
  // the room beside the glass is not the globe
  await page.mouse.click(8, 200);
  await expect(globe(page)).not.toHaveAttribute('data-shaken');
});

test('a house that is not found leaves the one before it, with the buttons it had', async ({ page }) => {
  await open(page, 'ok', LINK);
  await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7');
  await reveal(page);
  await button(page, 'Pane oma maja lumekuuli').click();
  await button(page, 'Kihnu muuseum').click();
  await expect(said(page)).toHaveText(/ei ole andmeid/);
  await expect(button(page, 'Jaga')).toHaveCount(0);
  await expect(button(page, 'Pane oma maja lumekuuli')).toBeVisible();
  // a link that does not open leaves the address of the house that is there
  for (const bad of [NOWHERE, '#katki']) {
    await page.evaluate((hash) => { location.hash = hash; }, bad);
    await expect(page).toHaveURL(new RegExp(`${LINK}$`));
  }
  await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7');
});

test('the address that comes late is written on its house, also when another was looked for meanwhile', async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((done) => { release = done; });
  await open(page);
  await page.route(/gazetteer\?address=199900001&/, async (r) => {
    await held;
    await r.fulfill({ json: { addresses: [at({})] }, headers: { 'access-control-allow-origin': '*' } });
  });
  await page.evaluate((hash) => { location.hash = hash; }, LINK);
  await expect(page.locator('main')).toHaveAttribute('data-state', 'sent');
  await reveal(page);
  await page.evaluate((hash) => { location.hash = hash; }, NOWHERE);
  release();
  await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7');
  await expect(said(page)).toHaveText(/ei ole andmeid/);
});

test('on a small phone held sideways the way out of putting right is on the screen', async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 325 });
  await open(page);
  await home(page);
  await button(page, 'Muuda').click();
  // this house has one roof
  await expect(button(page, 'Varjualune')).toHaveCount(0);
  await button(page, 'Uksed').click();
  await expect(button(page, 'Valmis')).toBeInViewport({ ratio: 1 });
  await expect(button(page, 'Uksed')).toBeInViewport({ ratio: 1 });
});

test('the house data that does not come is said so, and no other house is shown for it @phone', async ({ page }) => {
  await open(page);
  // as Cloudflare answers when the day's free requests are used up
  await page.route('**/api/eelvaade/**', (r) => r.fulfill({ status: 429, body: 'error code: 1027' }));
  await type(page, 'Männi tee 7');
  await page.getByRole('option').click();
  await expect(said(page)).toHaveText(/ei saa praegu kätte/);
  await expect(globe(page)).not.toHaveAttribute('data-shown');
});

test('a letter whose house does not come still says who wrote and what, beside what went wrong @phone', async ({ page }) => {
  const letter = (x: number) => toLink({ code: '', x, y: 6500250, color: '#a8483a', facts: NO_FACTS, changes: NO_CHANGES, words: { from: 'Mari', words: 'Tere, vanaema!' } }, paints);
  await page.route(HERE, (r) => r.fulfill({ status: 429, body: 'error code: 1027' }));
  await open(page, 'ok', letter(500250));
  await expect(said(page)).toHaveText(/ei saa praegu kätte/);
  await expect(page.getByText('„Tere, vanaema!“')).toBeVisible();
  await expect(page.getByText('Mari', { exact: true })).toBeVisible();
  // and where there is no such house
  await page.evaluate((hash) => { location.hash = hash; }, letter(600250));
  await expect(said(page)).toHaveText(/ei ole andmeid/);
  await expect(page.getByText('„Tere, vanaema!“')).toBeVisible();
});

test('the site is closed to all but its own files and the two registers, and can be found @phone', async ({ page, request }) => {
  const front = await request.get('/');
  expect(front.headers()['content-security-policy']).toContain("default-src 'none'");
  expect(await front.text()).not.toContain('noindex');
  const picture = /og:image" content="https:\/\/kuul\.khe\.ee(\/[^"]+)"/.exec(await front.text())?.[1] ?? '/puudub';
  for (const file of [picture, '/khe.svg', '/robots.txt', '/sitemap.xml']) expect((await request.get(file)).status(), file).toBe(200);
  const tile = await request.get('/api/eelvaade/v1/1000_13000');
  expect([tile.status(), tile.headers()['x-content-type-options']]).toEqual([200, 'nosniff']);
  // nothing of the shop
  for (const gone of ['/api/kink', '/telli/', '/tingimused.pdf', '/lumekuul/']) expect((await request.get(gone)).status(), gone).toBe(404);
  // and nothing that the page asks for is refused by its own policy
  const refused: string[] = [];
  page.on('console', (m) => { if (/Content Security Policy/i.test(m.text())) refused.push(m.text()); });
  await open(page);
  await home(page);
  expect(refused).toEqual([]);
});

/** The rows of the box that tells what is real, as they are read. */
const told = (page: Page) => page.locator('dl div').allTextContents();
const about = (page: Page) => button(page, 'Mis siin on päris?').click();
const FROM_MAP = ['Pikkus ja laius12,0 × 8,0 m', 'Kõrgus6,2 m', 'Puud kõrguskaardilei ole teada'];

test('the box tells what the state knows of a house that was typed, and what is not known', async ({ page }) => {
  await open(page);
  await about(page);
  await expect(page.getByText('Päris on maja kuju')).toBeVisible();
  await expect(page.locator('[data-bare]')).toBeHidden();
  await button(page, 'Sulge').click();
  await page.route('https://livekluster.ehr.ee/**', (r) => r.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: record }));
  await home(page);
  await about(page);
  await expect(page.locator('[data-bare]')).toBeVisible();
  expect(await told(page)).toEqual(['Kasutusel aastast1938', 'Korruseid2', 'Välisseinadpuit (vooder)', 'Katusplekk, eterniit', 'Ehitisealune pind96 m²', ...FROM_MAP]);
  await expect(page.getByText('Meie serverisse jõuab')).toBeHidden();
  await page.getByText('Mis andmed kuhu lähevad?').click();
  await expect(page.getByText('Meie serverisse jõuab')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Privaatsus' })).toHaveAttribute('href', 'https://khe.ee/privacy/?lang=et#visits');
});

test('of a sent house the register is asked when the box is opened, and nothing is told while it is under the snow @phone', async ({ page }) => {
  await open(page, 'ok', LINK);
  let asked = 0;
  let answers = false;
  await page.route('https://livekluster.ehr.ee/**', (r) => {
    asked++;
    return answers ? r.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: record }) : r.fulfill({ status: 503 });
  });
  await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7');
  await about(page);
  await expect(page.locator('[data-bare]')).toBeHidden();
  await button(page, 'Sulge').click();
  await reveal(page);
  expect(asked).toBe(0);
  await about(page);
  await expect(page.getByText('Ehitisregister praegu ei vasta.')).toBeVisible();
  expect(await told(page)).toEqual(['Kasutusel aastastei ole teada', 'Korruseidei ole teada', 'Välisseinadei ole teada', 'Katusei ole teada', 'Ehitisealune pindei ole teada', ...FROM_MAP]);
  await button(page, 'Sulge').click();
  answers = true;
  await about(page);
  await expect(page.getByText('puit (vooder)')).toBeVisible();
  await expect(page.getByText('Ehitisregister praegu ei vasta.')).toBeHidden();
  expect(asked).toBe(2);
});

test('a link that says which side is in front, how many homes there are and what is lit keeps saying so when the house is put right', async ({ page }) => {
  await open(page, 'ok', toLink({ code: '199900001', x: 500250, y: 6500250, color: '#a8483a', facts: NO_FACTS, changes: NO_CHANGES, front: 270, homes: 3, lit: 'home' }, paints));
  await reveal(page);
  await button(page, 'Muuda').click();
  await button(page, 'Kollane').click();
  await expect.poll(async () => (await keptIn(page))?.color).not.toBe('#a8483a');
  expect(await keptIn(page)).toMatchObject({ front: 270, homes: 3, lit: 'home' });
});

test('the side by the street is in front, with the door on it, and stays so for who gets the link', async ({ page }) => {
  await open(page);
  await streetTo(page, 'north');
  await home(page);
  const kept = await keptIn(page);
  expect(kept?.front).toBe(0);
  expect(kept?.changes.door).toMatchObject({ z: -4 });
  // the one who gets it asks nobody
  let asked = 0;
  await page.route('https://gsavalik.envir.ee/**', (r) => { asked++; return r.abort(); });
  await open(page, 'ok', new URL(page.url()).hash, true);
  await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7');
  expect(await keptIn(page)).toMatchObject({ front: 0, changes: { door: { z: -4 } } });
  expect(asked).toBe(0);
});

test('one touch puts the offered door where it really is, and that side comes to the front, here and for who gets the link', async ({ page }) => {
  // a driven browser does not count
  await page.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }); });
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  const counted: string[] = [];
  await page.route('**/api/n/*', (r) => { counted.push(r.request().url().split('/').at(-1) ?? ''); return r.fulfill({ status: 204 }); });
  await open(page);
  await streetTo(page, 'south');
  await home(page);
  expect((await keptIn(page))?.front).toBe(180);
  // the page still knows after a reload that nobody has put the door there
  await page.reload();
  await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7');
  await putRight(page);
  await button(page, 'Uksed').click();
  await expect(page.getByText('Puuduta seina seal, kus uks päriselt on.')).toBeVisible();
  const box = await globe(page).boundingBox();
  if (!box) throw new Error('no globe');
  const doors = async () => (await keptIn(page))?.changes;
  // the gable turned to the eye by hand
  const [x, y] = [box.x + box.width / 2, box.y + box.height * 0.55];
  await page.mouse.move(x + 70, y);
  await page.mouse.down();
  await page.mouse.move(x - 65, y, { steps: 6 });
  await page.waitForTimeout(150);
  await page.mouse.up();
  for (let i = 0; i < 30 && (await keptIn(page))?.front === 180; i++) {
    await page.mouse.click(x + 12 * ((i % 5) - 2), box.y + box.height * (0.64 - 0.03 * Math.floor(i / 5)));
  }
  expect(await keptIn(page)).toMatchObject({ front: 90, changes: { doors: [], door: { x: 6 } } });
  // from now on a touch brings one more
  await expect(page.getByText('Puuduta seina ja sinna tuleb uus uks.')).toBeVisible();
  await moves(page, 2.5);
  for (let i = 0; i < 60 && (await doors())?.doors.length === 0; i++) {
    await page.mouse.click(box.x + box.width * (0.4 + 0.55 * ((i * 0.618) % 1)), box.y + box.height * (0.4 + 0.3 * ((i * 0.755) % 1)));
  }
  expect(await doors()).toMatchObject({ door: { x: 6 }, doors: [{}] });
  await button(page, 'Valmis').click();
  await button(page, 'Jaga').click();
  await button(page, 'Kopeeri link').click();
  await expect.poll(() => counted.filter((step) => ['front', 'turned'].includes(step))).toEqual(['turned']);
});

/** The register's record of the invented house, with this use and so many homes in it. */
const recordWith = (kaosKood: string, homes: number, floors = '2') => ({ ehitis: {
  ...record.ehitis, ehitiseAndmed: { ...record.ehitis.ehitiseAndmed, kaosKood }, ehitisePohiandmed: { ...record.ehitis.ehitisePohiandmed, maxKorrusteArv: floors },
  ehitiseKehand: { kehand: [{ ehitiseOsad: { ehitiseOsa: Array.from({ length: homes }, () => ({ liik: 'K' })) } }] },
} });
/** Touches the house here and there until it is so. */
async function touchUntil(page: Page, until: () => Promise<boolean>, [from, wide] = [0.3, 0.5]): Promise<void> {
  const box = await globe(page).boundingBox();
  if (!box) throw new Error('no globe');
  for (let i = 0; i < 200 && !(await until()); i++) {
    await page.mouse.click(box.x + box.width * (from + wide * ((i * 0.618) % 1)), box.y + box.height * (0.45 + 0.25 * ((i * 0.755) % 1)));
  }
  expect(await until()).toBe(true);
}

test('a window picked by a touch gets a kind of its own, goes, and lets go for all of them', async ({ page }) => {
  await open(page);
  await home(page);
  await putRight(page);
  await button(page, 'Aknad').click();
  await expect(button(page, 'Võta ära')).toHaveCount(0);
  const changes = async () => (await keptIn(page))?.changes;
  const picked = () => button(page, 'Kõik aknad').isVisible();
  // one that the house has, not a new one
  await touchUntil(page, picked);
  await expect(page.getByText('Milline see aken on?')).toBeVisible();
  const before = await changes();
  await button(page, 'Väike aken').click();
  expect(await changes()).toMatchObject({ panes: [{ kind: 4 }], added: before?.added, style: before?.style });
  await expect(button(page, 'Väike aken')).toHaveAttribute('aria-pressed', 'true');
  // whoever gets the link has the same
  const { hash } = new URL(page.url());
  const other = await page.context().newPage();
  await open(other, 'ok', hash);
  await expect(globe(other)).toHaveAttribute('data-shown', 'Männi tee 7');
  expect((await keptIn(other))?.changes.panes).toEqual((await changes())?.panes);
  await other.close();

  await button(page, 'Kõik aknad').click();
  await expect(button(page, 'Väike aken')).toHaveAttribute('aria-pressed', 'false');
  await button(page, 'Lai aken').click();
  expect(await changes()).toMatchObject({ panes: [], style: { panes: 2 } });
  await touchUntil(page, picked);
  const count = async () => { const now = await changes(); return (now?.gone.length ?? 0) - (now?.added.length ?? 0); };
  const had = await count();
  await button(page, 'Võta ära').click();
  expect(await count()).toBe(had + 1);
  await expect(button(page, 'Võta ära')).toHaveCount(0);
});

test('a row house has a door for each home, a touch says which is one\'s own, and only that may be lit', async ({ page }) => {
  await open(page);
  await page.route('https://livekluster.ehr.ee/**', (r) => r.fulfill({ json: recordWith('11221', 3), headers: { 'access-control-allow-origin': '*' } }));
  await streetTo(page, 'south');
  await home(page);
  const kept = () => keptIn(page);
  expect(await kept()).toMatchObject({ homes: 3, front: 180, changes: { door: { x: 0, z: 4 }, doors: [] } });
  await putRight(page);
  await button(page, 'Uksed').click();
  await expect(page.getByText('Puuduta oma kodu ust.')).toBeVisible();
  await expect(button(page, 'Üks kodu rohkem')).toBeDisabled();
  // another home on the same side, the one furthest from the gable: a touch there would put a door in it
  await touchUntil(page, async () => {
    const door = (await kept())?.changes.door;
    return door?.z === 4 && Math.abs(door.x) > 2;
  }, [0.3, 0.13]);
  expect(await kept()).toMatchObject({ homes: 3, front: 180, changes: { doors: [] } });
  await button(page, 'Aknad').click();
  await button(page, 'Ainult meie kodu').click();
  expect((await kept())?.lit).toBe('home');
  // whoever gets the link has the same
  const { hash } = new URL(page.url());
  const other = await page.context().newPage();
  await open(other, 'ok', hash);
  await expect(globe(other)).toHaveAttribute('data-shown', 'Männi tee 7');
  expect(await keptIn(other)).toMatchObject({ homes: 3, lit: 'home' });
  await other.close();
  await button(page, 'Uksed').click();
  // a door that a hand has put somewhere stays there, however many homes there are
  const put = (await kept())?.changes.door;
  await button(page, 'Üks kodu vähem').click();
  expect(await kept()).toMatchObject({ homes: 2, changes: { door: put } });
  await button(page, 'Üks kodu vähem').click();
  // a house of one home, with nothing left of the others
  expect(await kept()).not.toHaveProperty('homes');
  expect(await kept()).not.toHaveProperty('lit');
  await expect(button(page, 'Üks kodu vähem')).toBeDisabled();
  await button(page, 'Üks kodu rohkem').click();
  expect((await kept())?.homes).toBe(2);
});

test('an offered door stays in the middle of its home, also after a reload, and a row house said to be one home is still asked', async ({ page }) => {
  await open(page);
  await page.route('https://livekluster.ehr.ee/**', (r) => r.fulfill({ json: recordWith('11221', 3), headers: { 'access-control-allow-origin': '*' } }));
  await streetTo(page, 'south');
  await home(page);
  const doors = async () => {
    await page.reload();
    await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7');
    await putRight(page);
    await button(page, 'Uksed').click();
  };
  await doors();
  await button(page, 'Üks kodu vähem').click();
  const { homes, changes } = await keptIn(page) ?? {};
  expect([homes, Math.abs(changes?.door?.x ?? 0)]).toEqual([2, 3]);
  await button(page, 'Üks kodu vähem').click();
  await doors();
  await expect(page.getByText('Kodusid majas')).toBeVisible();
});

test('of a sent row house the number of homes is put right, and a door that the sender had put there stays', async ({ page }) => {
  const door = { x: 0, y: 0, z: 4, nx: 0, nz: 1 };
  const more = { ...door, x: 2.5, kind: 1, paint: 1 };
  const sent = (front: number, own: typeof door, doors: (typeof more)[]) =>
    toLink({ code: '199900001', x: 500250, y: 6500250, color: '#a8483a', facts: NO_FACTS, changes: { ...NO_CHANGES, door: own, doors }, front, homes: 3 }, paints);
  const fewer = async () => {
    await reveal(page);
    await button(page, 'Muuda').click();
    await button(page, 'Uksed').click();
    await button(page, 'Üks kodu vähem').click();
  };
  await open(page, 'ok', sent(180, door, [more]));
  await fewer();
  const both = await keptIn(page);
  expect(both).toMatchObject({ homes: 2, front: 180, changes: { doors: [{ x: 2.5, z: 4 }] } });
  expect(Math.abs((both?.changes.door?.x ?? 2.5) - 2.5)).toBeGreaterThan(1.8);
  // taking a door away leaves the other homes theirs
  await button(page, 'Võta ära').click();
  await expect.poll(async () => (await keptIn(page))?.changes.doors.length).toBe(0);
  expect((await keptIn(page))?.homes).toBe(2);
  // nor does one in the gable leave it
  const gable = { x: 6, y: 0, z: 0, nx: 1, nz: 0 };
  await page.goto('about:blank');
  await open(page, 'ok', sent(90, gable, []));
  await fewer();
  expect(await keptIn(page)).toMatchObject({ homes: 2, front: 90, changes: { door: { x: 6, z: 0, nx: 1 } } });
});

test('in a block one\'s own windows are told by a touch, and stay lit alone', async ({ page }) => {
  await open(page);
  await page.route('https://livekluster.ehr.ee/**', (r) => r.fulfill({ json: recordWith('11222', 12, '3'), headers: { 'access-control-allow-origin': '*' } }));
  await home(page);
  const kept = () => keptIn(page);
  await putRight(page);
  await button(page, 'Uksed').click();
  await expect(page.getByText('Kodusid majas')).toBeHidden();
  await button(page, 'Aknad').click();
  await button(page, 'Ainult meie kodu').click();
  await expect(page.getByText('Puuduta oma kodu aknaid.')).toBeVisible();
  await touchUntil(page, async () => Array.isArray((await kept())?.lit));
  const told = await kept();
  expect(told).toMatchObject({ lit: [{}], changes: { gone: [], added: [] } });
  // whoever gets the link has the same window lit
  const { hash } = new URL(page.url());
  const other = await page.context().newPage();
  await open(other, 'ok', hash);
  await expect(globe(other)).toHaveAttribute('data-shown', 'Männi tee 7');
  expect((await keptIn(other))?.lit).toEqual(told?.lit);
  await other.close();
  await button(page, 'Kõik põlevad').click();
  expect(await kept()).not.toHaveProperty('lit');
  await expect(page.getByText('Puuduta akent, mida tahad muuta')).toBeVisible();
});

test('a touch on the offered door says that it is right, and the list of own globes knows whether it was said', async ({ page }) => {
  await open(page);
  await streetTo(page, 'south');
  await home(page);
  await open(page);
  await button(page, 'Sinu lumekuulid').click();
  await button(page, 'Männi tee 7').first().click();
  await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7');
  await putRight(page);
  await button(page, 'Uksed').click();
  const first = page.getByText('Puuduta seina seal, kus uks päriselt on.');
  await expect(first).toBeVisible();
  const before = (await keptIn(page))?.changes.door;
  const box = await globe(page).boundingBox();
  if (!box) throw new Error('no globe');
  // the door is in the middle of the long wall; a wall beside it would take it along
  for (let i = 0; i < 12 && (await first.isVisible()); i++) await page.mouse.click(box.x + box.width * (0.42 + 0.01 * i), box.y + box.height * 0.62);
  await expect(page.getByText('Puuduta seina ja sinna tuleb uus uks.')).toBeVisible();
  expect((await keptIn(page))?.changes).toMatchObject({ door: { nz: before?.nz }, doors: [] });
});

test('the largest home of an address is guessed by what lies round itself, not round the first one', async ({ page }) => {
  await open(page);
  const headers = { 'access-control-allow-origin': '*' };
  const large = { tunnus: '199900003', ads_oid: 'EE99900003', viitepunkt_x: '500300' };
  await page.route(/gazetteer\?address=M/, (r) => r.fulfill({ json: { addresses: [at({}), at(large)] }, headers }));
  await page.route(HERE, (r) => r.fulfill({ json: { buildings: [
    house({ size: [6, 3, 6] }), house({ etak: '3', ehr: large.tunnus, ads: large.ads_oid, x: 500300 }),
  ] } }));
  // south of the first one, north of the large one
  await page.route('https://gsavalik.envir.ee/**', (r) => {
    const url = new URL(r.request().url());
    const [west = 0, , east = 0] = (url.searchParams.get('bbox') ?? '').split(',').map(Number);
    const y = (west + east) / 2 > 500290 ? 6500270 : 6500230;
    const street = { geometry: { type: 'LineString', coordinates: [[500190, y], [500400, y]] }, properties: { nimetus: 'Männi tee', tyyp_tekst: 'Tänav' } };
    return r.fulfill({ headers, json: { features: url.search.includes('e_501_tee_j') ? [street] : [] } });
  });
  await home(page);
  expect(await keptIn(page)).toMatchObject({ x: 500300, front: 0 });
});

test('a sent house whose door has no room any more is sent on with the side in front that its new maker sees', async ({ page }) => {
  // the bearing says the gable, and no door is known
  await open(page, 'ok', toLink({ code: '199900001', x: 500250, y: 6500250, color: '#a8483a', facts: NO_FACTS, changes: NO_CHANGES, front: 90 }, paints));
  await reveal(page);
  await button(page, 'Muuda').click();
  await button(page, 'Tellis').click();
  await expect.poll(async () => (await keptIn(page))?.changes.style.wall).not.toBeNull();
  const kept = await keptIn(page);
  const door = kept?.changes.door;
  expect(door).toBeTruthy();
  expect(kept?.front).toBe(Math.round((Math.atan2(door?.nx ?? 0, -(door?.nz ?? 0)) * 180) / Math.PI + 360) % 360);
});

test('a map of streets that is slow, broken or silent keeps no house waiting', async ({ page }) => {
  for (const how of ['slow', 'broken', 'silent'] as const) {
    await open(page, 'ok', '', true);
    if (how === 'slow') await streetTo(page, 'north', 3500);
    else await page.route('https://gsavalik.envir.ee/**', (r) => (how === 'broken' ? r.fulfill({ headers: { 'access-control-allow-origin': '*' }, body: '<ows:ExceptionReport/>' }) : undefined));
    await home(page);
    // by its shape alone, although the slow one would have said north before it is given up
    expect((await keptIn(page))?.front, how).toBe(180);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  }
});

test('a home in a row house opens its building, also when the address points at the far end of it', async ({ page }) => {
  await open(page);
  const home = at({ ipikkaadress: 'Männi tee 7-3, Näidisküla, Näidisvald, Harju maakond', aadresstekst: 'Männi tee 7-3', tunnus: '199900001-3033345', ads_oid: 'ER99900003', viitepunkt_x: '500228' });
  await page.route(/gazetteer\?address=M/, (r) => r.fulfill({ json: { addresses: [home] }, headers: { 'access-control-allow-origin': '*' } }));
  await type(page, 'Männi tee 7-3');
  await page.getByRole('option').click();
  await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7-3');
});

test('a house that the 3D map lacks is drawn from its outline and says so, and one that is only near is not told of as the one asked for', async ({ page }) => {
  await open(page);
  const outline = { ruumikuju: [{ geometry: { type: 'Polygon', coordinates: [[[500244, 6500246], [500256, 6500246], [500256, 6500254], [500244, 6500254], [500244, 6500246]]] } }] };
  let known: object = { ehitis: { ...record.ehitis, ehitiseKujud: outline } };
  await page.route('https://livekluster.ehr.ee/**', (r) => r.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: known }));
  await page.route(HERE, (r) => r.fulfill({ json: { buildings: [house({ ehr: '', ads: '', x: 500258 })] } }));
  await home(page);
  await about(page);
  await expect(page.getByText('Riigi 3D-kaardil seda maja veel ei ole.')).toBeVisible();
  expect((await told(page)).filter((row) => /1938|Pikkus|Kõrgus/.test(row))).toEqual(['Kasutusel aastast1938', 'Pikkus ja laiusei ole teada', 'Kõrgusei ole teada']);

  known = record;
  await open(page, 'ok', '', true);
  await home(page);
  await about(page);
  await expect(page.getByText('Sellisena tunneb seda maja riik')).toBeVisible();
  expect((await told(page)).slice(0, 6)).toEqual(['Kasutusel aastastei ole teada', 'Korruseidei ole teada', 'Välisseinadei ole teada', 'Katusei ole teada', 'Ehitisealune pindei ole teada', FROM_MAP[0]]);
});


test.describe('on a phone with a sheet of its own to send by', () => {
  test.use({ hasTouch: true, isMobile: true });
  test('the link goes there, and is copied when the sheet does not open @phone', async ({ page }) => {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.addInitScript(() => {
      Object.assign(window, { opens: true, shared: [] });
      Object.assign(navigator, {
        canShare: () => true,
        share: (what: ShareData) => {
          const w = window as unknown as { opens: boolean; shared: ShareData[] };
          w.shared.push(what);
          return w.opens ? Promise.resolve() : Promise.reject(new TypeError('no sheet'));
        },
      });
    });
    await open(page);
    await home(page);
    await button(page, 'Jaga').click();
    await expect(button(page, 'Kopeeri link')).toHaveCount(0);
    await page.evaluate(() => { Object.assign(window, { opens: false }); });
    await button(page, 'Saada link').click();
    await expect(page.getByText('Link on kopeeritud. Kleebi see sõnumisse.')).toBeVisible();
    await expect(button(page, 'Saada link')).toBeVisible();
    await page.evaluate(() => { Object.assign(window, { opens: true }); });
    await button(page, 'Saada link').click();
    await expect(button(page, 'Saada veel kellelegi')).toBeVisible();
    const last = await page.evaluate(() => (window as unknown as { shared: ShareData[] }).shared.at(-1));
    expect(last?.url).toBe(await page.evaluate(() => location.href));
    expect(last?.text).toMatch(/Ava ja vaata, mis lume all on\.$/);
  });
  test('an iPhone gets the link alone, since its "Copy" leaves out one beside a text @phone', async ({ page }) => {
    await page.addInitScript(() => {
      CSS.supports = (what: string) => what === '-webkit-touch-callout';
      Object.assign(window, { shared: [] });
      Object.assign(navigator, {
        canShare: () => true,
        share: (what: ShareData) => { (window as unknown as { shared: ShareData[] }).shared.push(what); return Promise.resolve(); },
      });
    });
    await open(page);
    await home(page);
    await button(page, 'Jaga').click();
    await button(page, 'Saada link').click();
    await expect(button(page, 'Saada veel kellelegi')).toBeVisible();
    const last = await page.evaluate(() => (window as unknown as { shared: ShareData[] }).shared.at(-1));
    expect(last?.url).toBe(await page.evaluate(() => location.href));
    expect(last?.text).toBeUndefined();
  });
});

test('who got a globe keeps its picture by one button', async ({ page }) => {
  await open(page, 'ok', LETTER);
  await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7');
  await reveal(page);
  const file = page.waitForEvent('download');
  await button(page, 'Salvesta pilt').click();
  expect((await file).suggestedFilename()).toBe('lumekuul.jpg');
  await expect(said(page)).toHaveText('Pilt on salvestatud.');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test.describe('in Facebook on Android, whose browser saves nothing', () => {
  test.use({ userAgent: 'Mozilla/5.0 (Linux; Android 16; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/143.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/540.0.0.0;]' });
  test('the picture is shown, with what to do @phone', async ({ page }) => {
    await open(page, 'ok', LETTER);
    let files = 0;
    page.on('download', () => { files++; });
    await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7');
    await reveal(page);
    await button(page, 'Salvesta pilt').click();
    await expect(page.getByRole('dialog').getByText(/Hoia sõrme pildil/)).toBeVisible();
    await expect(page.locator('[data-kept] img')).toHaveAttribute('src', /^data:image\/jpeg/);
    expect(files).toBe(0);
  });
  test('who made the globe is told the same', async ({ page }) => {
    await open(page);
    await home(page);
    await button(page, 'Jaga').click();
    await button(page, 'Salvesta taustapilt').click();
    await expect(page.getByText(/Hoia sõrme pildil/)).toBeVisible();
  });
});

test('a sheet closes by a tap beside it, not by one on its edge', async ({ page }) => {
  await open(page);
  await button(page, 'Mis siin on päris?').click();
  const sheet = page.getByRole('dialog');
  // where it comes to rest
  await sheet.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  const box = await sheet.boundingBox();
  if (!box) throw new Error('no sheet');
  await page.mouse.click(box.x + 6, box.y + 6);
  await expect(sheet).toBeVisible();
  await page.mouse.click(box.x + box.width / 2, box.y - 40);
  await expect(sheet).toHaveCount(0);
});

test('an unknown address, a search that is down and a house without a shape each say so', async ({ page }) => {
  await open(page);
  await type(page, 'Tundmatu tänav');
  await expect(page.locator('[data-found]')).toHaveText('Sellist aadressi ei leitud.');
  await page.getByRole('combobox', { name: 'Aadress' }).fill('');
  // no tile here has it
  await button(page, 'Kihnu muuseum').click();
  await expect(said(page)).toHaveText(/ei ole andmeid/);
  await expect(button(page, 'Kirjuta oma aadress')).toBeVisible();
  await page.unrouteAll();
  await open(page, 'down');
  await type(page, 'Männi tee 7');
  await expect(page.locator('[data-found]')).toHaveText(/ei tööta/);
});

test('the random button brings some home of Estonia', async ({ page }) => {
  await open(page);
  await button(page, 'Näita suvalist maja').click();
  await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7');
});

test('a random home that comes late does not replace the address chosen meanwhile', async ({ page }) => {
  await open(page);
  let release = () => {};
  const held = new Promise<void>((done) => { release = done; });
  await page.route(/gazetteer\?address=(?!199900001)\d{9}&/, async (r) => {
    await held;
    await r.fulfill({ json: { addresses: [at({ aadresstekst: 'Suvaline 1' })] }, headers: { 'access-control-allow-origin': '*' } });
  });
  await button(page, 'Näita suvalist maja').click();
  await page.evaluate((hash) => { location.hash = hash; }, LINK);
  await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7');
  release();
  await page.waitForTimeout(500);
  await expect(globe(page)).toHaveAttribute('data-shown', 'Männi tee 7');
});

test('the picture stands there without the globe, which says so when it cannot be loaded', async ({ page }) => {
  await page.route(/\/scene-[^/]+\.js$/, (r) => r.abort());
  await open(page);
  await expect(said(page)).toHaveText(/ei avanenud/);
  expect(await globe(page).locator('.still .sharp').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
});

test('the share sheet sends the link, and saves the globe as a picture of the screen\'s size', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await open(page);
  await home(page);
  await button(page, 'Jaga').click();
  const sheet = page.getByRole('dialog', { name: 'Jaga' });
  await expect(button(page, 'Salvesta taustapilt')).toBeEnabled();
  const [drawn, screen] = await sheet.locator('img').evaluate(async (img: HTMLImageElement) => {
    await img.decode();
    return [[img.naturalWidth, img.naturalHeight], [window.screen.width, window.screen.height].map((n) => Math.round(n * devicePixelRatio))];
  });
  expect(drawn).toEqual(screen);
  const saved = page.waitForEvent('download');
  await button(page, 'Salvesta taustapilt').click();
  expect((await saved).suggestedFilename()).toBe('lumekuul.jpg');

  await button(page, 'Kopeeri link').click();
  await expect(sheet.locator('[data-send] + [role=status]')).toHaveText('Link on kopeeritud. Kleebi see sõnumisse.');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(page.url());

  await sheet.getByRole('button', { name: 'Sulge' }).click();
  await expect(sheet).toBeHidden();
  await expect(sheet.locator('img')).toHaveCount(0);
  await expect(button(page, 'Raputa')).toBeVisible();
});

test('a sent house comes with a wish at the turn of the year, and on no other day', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 31, 20));
  await open(page, 'ok', LINK);
  await expect(page.getByText('Head vana aasta lõppu!')).toBeVisible();
  await page.clock.setFixedTime(new Date(2027, 0, 1, 0, 5));
  await open(page, 'ok', LINK, true);
  await expect(page.getByText('Head uut aastat!')).toBeVisible();
  await page.clock.setFixedTime(new Date(2027, 1, 1));
  await open(page, 'ok', LINK, true);
  await expect(page.getByText('Sulle saadeti lumekuul')).toBeVisible();
});

test('a short link that does not open leaves the wish of the globe that is there', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2027, 0, 1, 12));
  await open(page, 'ok', LINK);
  await expect(page.getByText('Head uut aastat!')).toBeVisible();
  await expect(page.locator('[data-globe]')).toHaveAttribute('data-shown', /./);
  await page.evaluate(() => { location.hash = '#1-katki'; });
  await expect(said(page)).toHaveText(/poolik/);
  await expect(page.getByText('Head uut aastat!')).toBeVisible();
});

test('what is done is counted by its name alone, and a reload is not', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  // a driven browser does not count
  await page.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }); });
  const counted: string[] = [];
  await page.route('**/api/n/*', (r) => {
    counted.push(`${new URL(r.request().url()).pathname.slice('/api/n/'.length)}${r.request().postData() ?? ''}`);
    return r.fulfill({ status: 204 });
  });
  await open(page, 'ok', LINK);
  await reveal(page);
  await page.reload();
  await button(page, 'Pane oma maja lumekuuli').click();
  await page.getByRole('combobox', { name: 'Aadress' }).fill('Männi tee 7');
  await page.getByRole('option').click();
  await button(page, 'Jaga').click();
  await button(page, 'Kopeeri link').click();
  // the short link is not there in this test
  await expect.poll(() => counted).toEqual(['visited', 'typed', 'after', 'sent', 'long', 'front']);
  // the side that was offered is told of once
  await button(page, 'Kopeeri link').click();
  await expect.poll(() => counted.slice(5)).toEqual(['front', 'sent', 'long']);
  counted.length = 5;
  await page.reload();
  await expect(button(page, 'Muuda')).toBeVisible();
  await page.goto('about:blank');
  await page.goto('/');
  await expect.poll(() => counted).toEqual(['visited', 'typed', 'after', 'sent', 'long', 'opened']);
  await page.reload();
  await expect(button(page, 'Kirjuta oma aadress')).toBeVisible();
  expect(counted).toHaveLength(6);
  // a post's own link, as Facebook passes it on: it is counted once and is not in what is sent on
  await page.goto('about:blank');
  await page.goto(`/?facebook&fbclid=abc${LINK.slice(LINK.indexOf('#'))}`);
  await expect.poll(() => counted.slice(6)).toEqual(['facebook', 'visited']);
  expect(new URL(page.url()).search).toBe('');
  await page.reload();
  await expect(page.locator('[data-globe] canvas')).toBeVisible();
  expect(counted).toHaveLength(8);
  // without the mark by the site before it, which a reload keeps: here while the house is still on its way
  await page.route('**/api/eelvaade/**', () => undefined);
  await page.goto('about:blank');
  await page.goto(`/${LINK.slice(LINK.indexOf('#'))}`, { referer: 'https://l.facebook.com/' });
  await expect.poll(() => counted.slice(8)).toEqual(['viafacebook']);
  await page.reload();
  expect(await page.evaluate(() => document.referrer)).toBe('https://l.facebook.com/');
  await expect(page.locator('[data-globe] canvas')).toBeVisible();
  expect(counted).toHaveLength(9);
  // a link that is cut, and one whose house does not come, each once
  await page.goto('about:blank');
  await page.goto('/#abcd');
  await expect.poll(() => counted.slice(9)).toEqual(['broken', 'opened']);
  await page.route('**/api/eelvaade/**', (r) => r.abort());
  await page.goto('about:blank');
  await page.goto(`/${LINK.slice(LINK.indexOf('#'))}`);
  await expect.poll(() => counted.slice(11)).toEqual(['lost']);
  await page.reload();
  await expect(said(page)).toHaveText(/ei saa praegu kätte/);
  expect(counted).toHaveLength(12);
});

test('a link that brings no house is counted by why', async ({ page }) => {
  const counted: string[] = [];
  await page.route('**/api/n/*', (r) => {
    counted.push(new URL(r.request().url()).pathname.slice('/api/n/'.length));
    return r.fulfill({ status: 204 });
  });
  await page.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }); });
  await open(page, 'ok', NOWHERE);
  await expect(said(page)).toHaveText(/kuju kohta ei ole andmeid/);
  await expect.poll(() => counted).toEqual(['bare']);
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  await open(page, 'ok', LINK, true);
  await expect(said(page)).toHaveText(/ei näita 3D-pilti/);
  await expect.poll(() => counted).toEqual(['bare', 'flat']);
});
