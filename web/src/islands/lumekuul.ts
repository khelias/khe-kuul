import { backCloses, openLayer, wireRoomsMenu } from '@khelias/ui/back';
import { PAGES } from '../../content/copy/index.ts';
import { paints, places } from '../../content/copy/lumekuul.ts';
import { anyHome } from '../globe/anywhere.ts';
import { savesNothing } from '../globe/apps.ts';
import { drawBare } from '../globe/bare.ts';
import { MOST_MEN, OWN, USUAL_YARD, type Own, type Yard } from '../globe/company.ts';
import { count } from '../globe/count.ts';
import { placeOf } from '../globe/steps.ts';
import { shapeOf } from '../globe/handmade/blueprint.ts';
import { fetchHandmade } from '../globe/handmade/index.ts';
import type { Letter } from '../globe/letter.ts';
import { bare, fromLink, MOST_DOORS, MOST_LIT, MOST_PANES, toLink, type Kept } from '../globe/link.ts';
import { shakenByApp, watchPhone } from '../globe/motion.ts';
import { ownColours } from '../globe/own.ts';
import { newYear } from '../globe/newyear.ts';
import { glassRadius, turnOf } from '../globe/place.ts';
import { forget, globes, remember } from '../globe/shelf.ts';
import { cutOff, isShort, lengthen, shorten } from '../globe/short.ts';
import { fetchMap, readTrees } from '../globe/trees.ts';
import { clean, LONGEST, type Words } from '../globe/words.ts';
import { watchForNewer } from '../globe/newer.ts';
import { addDoor, doorBeside, doorCount, doorUnderTouch, editDoor, giveKind, moveDoor, removeDoor, toggleOpen, toggleWindow } from '@khelias/geo/house/repair';
import type { House } from '../globe/building.ts';
import type { Stage, Touch } from '../globe/scene.ts';
import { NO_FACTS, readAreas, readFacts, readRecord } from '@khelias/geo/house/register';
import { homeAt, homesIn, isRow } from '@khelias/geo/house/row';
import { isSmall, NO_CHANGES, same, touched, WINDOWS, type Changes, type MoreDoor, type OnWall } from '@khelias/geo/house/shape';
import { sideOfWall } from '@khelias/geo/house/front';
import { askAround } from '@khelias/geo/state/around';
import { fetchBuildingData, type EhrBuildingPayload } from '@khelias/geo/state/ehr';
import { isResidential, searchAddresses } from '@khelias/geo/state/inads';
import { fromRegister } from '@khelias/geo/state/lod1';
import { EDGE_MARGIN_M, HOME_MARGIN_M, fetchTileBuildings, matchBuilding, pickBuilding, wholeCode, type TileForm } from '@khelias/geo/state/select';
import type { AddressPick, TileBuilding } from '@khelias/geo/state/types';

/** The page is written in one language, and its script speaks the same. */
const language = document.documentElement.lang === 'en' ? 'en' : 'et';
const { t, names, told } = PAGES[language];

function need<T extends Element>(selector: string): T {
  const el = document.querySelector<T>(selector);
  if (!el) throw new Error(`lumekuul: no ${selector}`);
  return el;
}
const all = <T extends HTMLElement>(selector: string) => [...document.querySelectorAll<T>(selector)];
const tapped = (selector: string, what: (b: HTMLButtonElement) => void) => {
  all<HTMLButtonElement>(selector).forEach((b) => { b.addEventListener('click', () => { what(b); }); });
};

const page = need<HTMLElement>('main');
const host = need<HTMLElement>('[data-globe]');
const status = need<HTMLElement>('[data-status]');
const said = need<HTMLElement>('[data-said]');
const found = need<HTMLElement>('[data-found]');
const form = need<HTMLFormElement>('[data-form]');
const input = need<HTMLInputElement>('[data-address]');
const list = need<HTMLUListElement>('[data-list]');
const examples = need<HTMLElement>('[data-places]');
const search = need<HTMLDialogElement>('[data-dialog="search"]');
const about = need<HTMLDialogElement>('[data-dialog="about"]');
const sheet = need<HTMLDialogElement>('[data-dialog="share"]');
const framed = need<HTMLElement>('[data-screen]');
const save = need<HTMLButtonElement>('[data-save]');
const given = need<HTMLElement>('[data-given]');
/** what became of the link, under its button until the sheet is opened again */
const wentTo = need<HTMLElement>('[data-went]');
const signing = need<HTMLDialogElement>('[data-dialog="sign"]');
const sign = need<HTMLInputElement>('[data-sign]');
const keeping = need<HTMLDialogElement>('[data-dialog="keep"]');
const kept = need<HTMLElement>('[data-kept]');
const keepNow = need<HTMLButtonElement>('[data-keep-now]');
const keepSaid = need<HTMLElement>('[data-keep-said]');

const card = need<HTMLElement>('[data-card]');
const cardWords = need<HTMLElement>('[data-words]');
const cardFrom = need<HTMLElement>('[data-from]');
const ask = need<HTMLElement>('[data-ask]');
const other = need<HTMLButtonElement>('[data-other]');
const by = need<HTMLInputElement>('[data-by]');
const note = need<HTMLInputElement>('[data-note]');
/** the button and the sheet that it opens */
const shareNames = all('[data-share-name]');
const sendName = need<HTMLElement>('[data-send-name]');
/** The wish of this very moment: a page may stay open over midnight. */
function greeting(): string {
  const side = newYear(new Date());
  return side ? t.greetings[side] : '';
}

/** What the page is doing: waiting for an address, fetching a house, keeping one that somebody sent under the snow until it is
 * shaken, showing it or one of the person's own choice, or letting it be put right. */
type State = 'empty' | 'busy' | 'sent' | 'shown' | 'visit' | 'edit';
let state: State = 'empty';
/** The words of a sent house that is on its way, or never came. */
let coming: Words | null = null;
/** They are still locked: a short link says nothing of them before it is opened. */
let unread = false;
/** What the sender of the house says, as long as it is the sender's. */
const letter = () => coming ?? (shown && whose === 'sent' ? (shown.words ?? {}) : null);

function showLetter(): void {
  const theirs = letter();
  if (theirs) {
    // in quotation marks: a stranger's words are not the page's
    cardWords.textContent = theirs.words ? `${t.quotes[0]}${theirs.words}${t.quotes[1]}` : unread ? '' : greeting();
    cardWords.classList.toggle('long', cardWords.textContent.length > 40);
    cardFrom.textContent = theirs.from ?? '';
  }
  card.hidden = !theirs || state === 'edit';
}
let closing: (() => void) | null = null;
function turnTo(next: State): void {
  state = page.dataset.state = next;
  // the phone's "Back" closes the panel as it does a dialog
  closing?.();
  closing = next === 'edit' ? openLayer(putAway) : null;
  // what was made by hand cannot be put right, only sent on
  need<HTMLElement>('[data-adopt]').hidden = handmade;
  need<HTMLElement>('[data-edit]').hidden = handmade;
  need<HTMLElement>('[data-pass]').hidden = !handmade;
  all('[data-for]').forEach((el) => { el.hidden = el.dataset.for !== next; });
  showLetter();
  shareNames.forEach((el) => { el.textContent = whose === 'mended' ? t.back : t.share; });
  // what algus.js set until now
  delete document.documentElement.dataset.opens;
  delete document.documentElement.dataset.worded;
  globe?.near(next === 'edit');
  // what somebody sent is not written on: a tap on its plate shakes it like the rest
  globe?.pen(next !== 'visit' && next !== 'edit');
  if (next !== 'edit') globe?.mark(null);
  askColours(null);
}

/** What the register does not know and a house is known by: the colour of its walls and then of its frames. They are asked once,
 * when the snow is down. */
type Asked = 'walls' | 'frames' | 'yard';
const ASKED: readonly Asked[] = ['walls', 'frames', 'yard'];
let asking: Asked | null = null;
const ASK_MS = 4500;
let unasked = false;
let soon = 0;
function askColours(what: Asked | null): void {
  clearTimeout(soon);
  asking = what;
  ask.hidden = !what;
  if (what) need<HTMLElement>('[data-asked]').textContent = { walls: t.askWalls, frames: t.askFrames, yard: t.askYard }[what];
  all('[data-asks]').forEach((row) => { row.hidden = row.dataset.asks !== what; });
}
tapped('[data-fits]', () => {
  const next = asking && ASKED[ASKED.indexOf(asking) + 1];
  askColours(next === 'yard' && !globe?.roomy() ? null : (next ?? null));
});

const passing = new Map<HTMLElement, number>();
/** Says something that has passed in a few seconds. */
function say(where: HTMLElement, text: string, ms = 4000): void {
  clearTimeout(passing.get(where));
  where.textContent = text;
  passing.set(where, window.setTimeout(() => { where.textContent = ''; }, ms));
}
function tell(text: string): void {
  clearTimeout(passing.get(status));
  status.textContent = text;
}

// ---- the globe ----

let globe: Stage | null = null;
let shown: Kept | null = null;
/** the wait before what is written goes into the link */
let writing = 0;
/** the plate has letters that the link does not have yet */
let signed = false;
/** Whose the house in the globe is: the sender's of the link that opened the page, chosen here, or a sent one put right here, which
 * goes back to its sender. */
type Whose = 'sent' | 'mine' | 'mended';
let whose: Whose = 'mine';
/** The short link that it came by. */
let cameBy: string | null = null;
/** The buildings at the address of the house that is there, itself first and then the likeliest. */
let rivals: readonly AddressPick[] = [];

/** The side that was guessed to be in front of the house that is there, until it is counted whether it was right. */
let offered: number | undefined;
/** Whether the building that is there was made by hand, as its link says, and not worked out. */
let handmade = false;
/** Whether that is a poker chip and no building. */
let chip = false;
/** Whether a hand has put its front door where it is: until then a touch moves that door, afterwards it brings one more. */
let placed = false;
/** Whether it is a row house, by the register or by its link: only then it is asked how many homes it has. */
let inRow = false;
/** Whether a touch on a window says that it is one's own home's. */
let lighting = false;

/** Whether somebody has made the house in the globe theirs, by its address or by putting it right, and not only looked at it. */
let made = false;

/** Where the page comes to rest when nothing is being fetched. */
const rest = (): State => (!shown ? 'empty' : whose === 'sent' ? 'visit' : 'shown');

const files = import('../globe/scene.ts');
// algus.js loads the page again
files.then(() => { try { sessionStorage.removeItem('again'); } catch { /* it is not kept here */ } }, () => { document.dispatchEvent(new Event('lost')); });
const stage = files.then((scene) => {
  globe = scene.openStage(host);
  if (!globe) tell(t.noWebgl);
  // it begins in a storm: a house that is on its way comes out of it, or the clearing that waits for one
  else if (state === 'empty') globe.clear(t.plate);
  else globe.storm(state === 'sent' ? t.who : '');
  return globe;
});
stage.catch(() => { tell(t.failed); });

/** What a reload finds of whose the house is, and whether it is still under the snow. */
const standing = () => ({ mine: whose !== 'sent', back: whose === 'mended', sealed: held !== null, offered, placed, sure: placed, inRow });
/** What the page has noted on the entry of the history that it stands on; the mark of a dialog (@khelias/ui/back) alone says nothing of
 * the house, as algus.js knows too. */
const noted = <T extends object>(): T | null => {
  const entry = history.state as T | null;
  return entry && Object.keys(entry).some((k) => k !== 'kheLayers') ? entry : null;
};
const nameOnShelf = ({ code, x, y, hand }: Kept) => hand ?? (code || `${String(x)} ${String(y)}`);
/** What the address bar has for a house. What came by a short link is passed on by it for as long as it is what came. */
const linkOf = (house: Kept) => (whose === 'sent' && cameBy ? `#${cameBy}` : toLink(house, paints));
function keep(change: Partial<Kept>): void {
  if (!shown) return;
  shown = { ...shown, ...change };
  const link = toLink(shown, paints);
  // the entry may be a panel's or a dialog's (@khelias/ui/back)
  const { kheLayers } = (history.state ?? {}) as { kheLayers?: unknown };
  history.replaceState({ ...standing(), ...(kheLayers !== undefined && { kheLayers }) }, '', linkOf(shown));
  // a browser's own "share" would send it in place of the link; for one that opened with a link algus.js has done it
  document.querySelector('link[rel="canonical"]')?.remove();
  if (made && whose !== 'sent') remember({ house: nameOnShelf(shown), label: shown.words?.sign || (shown.words?.address ?? t.nameless), link, placed, offered, inRow });
}

/** The kinds that can be chosen, as their buttons and a house's style name them. */
const KINDS = ['wall', 'panes', 'door', 'paint', 'frame'] as const;
/** The door that the panel puts right, 0 the front door. */
let picked = 0;
/** The window that it puts right; null for all of them. */
let pane: OnWall | null = null;
const thePane = () => (pane && globe?.fittings()?.windows.find((w) => pane && same(w, pane, 0.6, 0.6))) ?? null;
/** What it is like, and so the next one that is put there. */
function pickedLook(): Pick<MoreDoor, 'kind' | 'paint'> {
  const own = shown?.changes.doors[picked - 1];
  const style = globe?.style();
  return { kind: own?.kind ?? style?.door ?? 0, paint: own?.paint ?? style?.paint ?? 0 };
}
/** Marks what the house has. */
function showStyle(): void {
  const style = globe?.style();
  if (!style || !shown) return;
  const press = (what: string, value: string) => {
    all(`[data-${what}]`).forEach((b) => { b.setAttribute('aria-pressed', String(b.dataset[what] === value)); });
  };
  press('colour', shown.color);
  const { kind: door, paint } = pickedLook();
  const own = thePane()?.own;
  for (const kind of KINDS) press(kind, String({ ...style, door, paint, panes: own ? WINDOWS.indexOf(own) : style.panes }[kind]));
  showDoors();
  showHomes();
  const yard = shown.yard ?? USUAL_YARD;
  for (const what of OWN) all(`[data-own="${what}"]`).forEach((b) => { b.setAttribute('aria-pressed', String(yard[what])); });
  all('[data-men]').forEach((b) => { b.setAttribute('aria-label', `${t.men}: ${String(globe?.men() ?? 0)}`); });
  all('[data-count]').forEach((b) => { b.textContent = String(globe?.men() ?? 0); });
}
/** Without the doors of the other homes, which are where their homes are. */
const byHand = (fittings: House['fittings'], { doors }: Changes): House['fittings'] => ({ ...fittings, doors: fittings.doors.slice(0, 1 + doors.length) });
/** The homes of a row house, and what is lit. */
function showHomes(): void {
  // as many as there is room for
  const homes = globe?.fittings()?.row?.count ?? 1;
  const alone = lighting || (shown?.lit === 'home' && homes > 1);
  need<HTMLElement>('[data-homes]').hidden = !inRow;
  need<HTMLElement>('[data-home-count]').textContent = String(homes);
  all<HTMLButtonElement>('[data-home]').forEach((b) => { b.disabled = b.dataset.home === '1' ? homes >= (globe?.roomFor() ?? 0) : homes < 2; });
  // where a block's flats are nobody knows, so there each window is told by a touch
  need<HTMLElement>('[data-lights]').hidden = pane !== null || (homes < 2 && !isBlock());
  need<HTMLElement>('[data-one-window]').hidden = pane === null;
  all('[data-lit]').forEach((b) => { b.setAttribute('aria-pressed', String((b.dataset.lit === 'home') === alone)); });
  need<HTMLElement>('[data-windows-hint]').textContent = lighting ? t.litHint : pane ? t.windowHint : t.windowsHint;
}
/** Three storeys or more, one over the other. */
function isBlock(): boolean {
  const floors = shown?.facts?.floors;
  return !!known && known.main.tyyp === 10 && (floors ? floors > 2 : !isSmall(known.main));
}
/** Which door is being put right, and what can be done with it. */
function showDoors(): void {
  const there = globe?.fittings();
  const fittings = there && shown && byHand(there, shown.changes);
  const count = fittings ? doorCount(fittings) : 0;
  need<HTMLElement>('[data-less-door]').hidden = count < 2;
  need<HTMLElement>('[data-door-hint]').textContent = count > 1 ? t.doorsHint : there?.row ? t.homesHint : placed || count === 0 ? t.doorHint : t.doorFirst;
  // with one door there is nothing to tell apart, but for one's own among the other homes'
  const door = part === 'door' && (count > 1 || there?.row) ? picked : null;
  globe?.mark(state === 'edit' ? (part === 'windows' ? pane : door) : null);
}
/** The front door, or the next one on a house that has no room for it. */
const firstDoor = () => Math.max(0, globe?.fittings()?.doors.findIndex((d) => d !== null) ?? 0);
function pickDoor(which = firstDoor()): void {
  picked = which;
  pane = null;
  showStyle();
}
function pickPane(which: OnWall | null): void {
  pane = which;
  showStyle();
}
/** Who puts a house right has the right one, and a sent one is theirs from the first change on, not when it is only looked at. */
function accept(): void {
  if (whose === 'sent') takeOver('mended');
  dropName();
  made = true;
  rivals = [];
  other.hidden = true;
}
/** The house as somebody puts it right. */
function change(changes: Kept['changes'], homes = shown?.homes): void {
  accept();
  const before = globe?.lacking() ?? [];
  const stands = globe?.change(changes, homes, !placed) ?? { changes, front: undefined, homes, rowLeft: undefined };
  keep({ changes: stands.changes, ...(stands.front !== undefined && { front: stands.front }), homes: stands.homes, rowLeft: stands.rowLeft });
  // the path to a door that was moved may take somebody's place
  if (globe?.lacking().some((what) => !before.includes(what))) crowded();
  showStyle();
}
/** The choice that a sent house has already: a tap on it changes nothing, so the house stays its sender's. */
const asSent = (b: HTMLElement) => whose === 'sent' && b.getAttribute('aria-pressed') === 'true';
tapped('[data-colour]', (b) => {
  if (asSent(b)) return;
  const color = b.dataset.colour ?? '';
  accept();
  globe?.paint(color);
  keep({ color });
  showStyle();
});
for (const kind of KINDS) {
  tapped(`[data-${kind}]`, (b) => {
    // the kind that most windows have still changes the ones that are of another
    const levels = kind === 'panes' && !pane && !!shown?.changes.panes.length;
    if (!shown || (asSent(b) && !levels)) return;
    const value = Number(b.dataset[kind]);
    if (kind === 'panes') {
      givePane(value);
      return;
    }
    const look = kind === 'door' ? { kind: value } : kind === 'paint' ? { paint: value } : null;
    const beside = picked > 0 && look;
    change(beside ? editDoor(shown.changes, picked, beside) : { ...shown.changes, style: { ...shown.changes.style, [kind]: value } });
  });
}

/** The picked window of this kind, or all of them. */
function givePane(kind: number): void {
  const fittings = globe?.fittings();
  if (!shown || !fittings) return;
  const { changes } = shown;
  const window = thePane();
  // one that is not there any more: nobody meant all of them
  if (pane && !window) {
    pickPane(null);
    return;
  }
  if (!window) {
    said.textContent = '';
    change({ ...changes, panes: [], style: { ...changes.style, panes: kind } });
    return;
  }
  const given = giveKind(fittings, changes, window, kind);
  if (!given) {
    say(said, window.own || changes.panes.length < MOST_PANES ? t.noSuchWindow : t.enoughKinds);
    return;
  }
  const { lit } = shown;
  pane = given.window;
  repaired(given.changes, '');
  // one that had to move keeps its light
  if (Array.isArray(lit) && lit.some((w) => same(w, window, 0.6, 0.6))) light(lit.map((w) => (same(w, window, 0.6, 0.6) ? given.window : w)));
}
/** The buttons for one window go with what they did, and a keyboard would be lost with them. */
const toWindows = () => { need<HTMLElement>('[data-tab="windows"]').focus(); };
tapped('[data-less-window]', () => {
  const fittings = globe?.fittings();
  const window = thePane();
  if (!shown || !fittings || !window) return;
  const changes = toggleWindow(fittings, shown.changes, window);
  if (changes) pane = null;
  repaired(changes, t.noWindow);
  if (changes) toWindows();
});
tapped('[data-every-window]', () => {
  said.textContent = '';
  pickPane(null);
  toWindows();
});

tapped('[data-home]', (b) => {
  if (!shown) return;
  const homes = (globe?.fittings()?.row?.count ?? 1) + Number(b.dataset.home);
  // one home is a house like any other, all of it one's own
  if (homes < 2 && shown.lit === 'home') light(undefined);
  change(shown.changes, homes < 2 ? 0 : homes);
});
/** Lights these windows only, or as many as there were. */
function light(lit: Kept['lit']): void {
  accept();
  globe?.light(lit);
  keep({ lit });
}
tapped('[data-lit]', (b) => {
  if (asSent(b)) return;
  const home = b.dataset.lit === 'home';
  const row = home && !!globe?.fittings()?.row;
  lighting = home && !row;
  said.textContent = '';
  if (row || shown?.lit) light(row ? 'home' : undefined);
  showHomes();
});
/** Says of a window in a block that it is one's own home's, or that it is not. */
function tapWindow(fittings: House['fittings'], spot: Touch | null): void {
  const window = spot && touched(fittings.windows, spot, fittings.kind);
  if (!window) {
    say(said, t.missedWindow);
    return;
  }
  const now = Array.isArray(shown?.lit) ? shown.lit : [];
  const others = now.filter((w) => !same(w, window, 0.6, 0.6));
  if (others.length === now.length && now.length >= MOST_LIT) {
    say(said, t.enoughLit);
    return;
  }
  said.textContent = '';
  const { x, y, z, nx, nz } = window;
  const lit = others.length < now.length ? others : [...now, { x, y, z, nx, nz }];
  light(lit.length > 0 ? lit : undefined);
}

/** Who and what is in the yard. */
function furnish(yard: Yard, added?: Own | 'men'): boolean {
  if (!shown || !globe) return false;
  const before = globe.lacking();
  globe.yard(yard);
  // neither what was added nor anything that stood there may be left out
  if (added && globe.lacking().some((what) => what === added || !before.includes(what))) {
    globe.yard(shown.yard ?? USUAL_YARD);
    return false;
  }
  accept();
  keep({ yard });
  showStyle();
  return true;
}
const crowded = () => { say(state === 'edit' ? said : status, t.noRoom); };
tapped('[data-men]', () => {
  const yard = shown?.yard ?? USUAL_YARD;
  // those that are really there: a small yard may not have room for the usual one
  const men = globe?.men() ?? 0;
  // after the last one that there is room for it begins again
  if (men < MOST_MEN && furnish({ ...yard, men: men + 1 }, 'men')) return;
  if (men > 0 || whose !== 'sent') furnish({ ...yard, men: 0 });
  if (men === 0) crowded();
});
tapped('[data-own]', (b) => {
  const what = OWN.find((k) => k === b.dataset.own);
  const yard = shown?.yard ?? USUAL_YARD;
  if (what && !furnish({ ...yard, [what]: !yard[what] }, yard[what] ? undefined : what)) crowded();
});

/** The register is quick or not waited for: without it the house gets what is usual. */
const REGISTER_MS = 2500;
/** and so are its trees */
const TREES_MS = 3000;
let load: AbortController | null = null;
/** the lookup of the address of the house that is there */
let plate: AbortController | null = null;
/** the address of the house that is there, as far as it is known */
let addressed = '';
/** settles when the plate has its address */
let naming: Promise<unknown> = Promise.resolve();
/** After this long the wait is the network's. */
const SLOW_MS = 6000;
/** and only after this is the house given up */
const SHAPES_MS = 20_000;
let late = 0;
/** Begins to look for another house, in the place of any that is still being looked for; `sent` stays under the snow. */
function begin(sent = false, words: Words | null = null, locked = false): AbortSignal {
  load?.abort();
  load = new AbortController();
  coming = words;
  unread = locked;
  held?.over();
  held = sent ? hold() : null;
  turnTo(sent ? 'sent' : 'busy');
  tell(sent ? shakeIt() : t.loading);
  globe?.storm(sent ? t.who : '');
  clearTimeout(late);
  late = window.setTimeout(() => { tell(t.slow); }, SLOW_MS);
  return load.signal;
}
/** Comes to rest, with what went wrong or nothing. */
function settle(trouble: string): void {
  clearTimeout(late);
  // "Back" to a globe that does not come now: it stays there to be tried once more, and the one that is still here goes over it
  const there = noted<{ tried?: boolean }>();
  if (trouble === t.busy && shown && there && !there.tried && location.hash !== linkOf(shown)) {
    history.replaceState({ ...history.state as object, tried: true }, '');
    history.pushState(standing(), '', linkOf(shown));
  }
  // the address bar may still hold a link that did not open
  keep({});
  if (held && !trouble) {
    coming = null;
    tell(shakeIt());
    held.ready();
    return;
  }
  // a letter without its house still says who wrote
  if (!trouble || shown) coming = null;
  arrive(trouble);
}
/** Once a sent house is out of the snow, other buttons stand where "Raputa" was: for so long a tap there is still meant for it. */
const MEANT_MS = 800;
let cameOut = -Infinity;
/** The snow comes down. */
function arrive(trouble = ''): void {
  if (held && !trouble) cameOut = performance.now();
  held?.over();
  held = null;
  keep({});
  globe?.clear(t.plate);
  turnTo(rest());
  tell(state !== 'visit' ? '' : !handmade ? t.real : chip ? t.realChip : t.realByHand);
  // over a house that is there it passes
  if (trouble && shown) say(status, trouble, 7000);
  else if (trouble) tell(trouble);
  tellHouse();
  hint();
  if (!unasked || state !== 'shown') return;
  unasked = false;
  soon = window.setTimeout(() => { askColours('walls'); }, ASK_MS);
}

// ---- a sent house under the snow ----

/** Shakes count from here on: who opens a link moves the phone anyway. */
const CALM_MS = 1500;
/** Then the snow comes down by itself. */
const PATIENCE_MS = 8000;
interface Held {
  /** the house is in the globe */
  ready(): void;
  /** a tap is about to shake it: it does not come out meanwhile */
  touched(): void;
  /** somebody shook it: by the button or a tap, or by the phone, which may be too early */
  shaken(phone: boolean): void;
  over(): void;
}
let held: Held | null = null;
const inApp = shakenByApp(navigator.userAgent);
const lost = savesNothing(navigator.userAgent);
const shakeIt = () => (inApp ? t.whatTap : moves ? t.whatPhone : t.what);
function hold(): Held {
  let ready = false;
  /** since when it could be shaken: the house is there and somebody sees it */
  let since = Infinity;
  let wanted = false;
  let asking = false;
  let timer = 0;
  let frame = 0;
  const stop = () => {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
  };
  const begins = () => {
    since = performance.now();
    if (!asking) timer = window.setTimeout(() => { arrive(); }, CALM_MS + PATIENCE_MS);
  };
  /** counts only while somebody can see it */
  const patience = () => {
    stop();
    since = Infinity;
    if (!ready || document.hidden) return;
    // from the frame after the one that draws the house: that one can hold a slow phone for longer than the calm lasts
    frame = requestAnimationFrame(() => { frame = requestAnimationFrame(begins); });
  };
  document.addEventListener('visibilitychange', patience);
  return {
    ready() {
      ready = true;
      if (wanted) {
        arrive();
        return;
      }
      globe?.ready();
      patience();
    },
    touched() {
      asking = true;
      clearTimeout(timer);
    },
    shaken(phone) {
      if (!phone) asking = false;
      if (ready && (!phone || performance.now() - since > CALM_MS)) arrive();
      else if (!phone) {
        wanted = true;
        tell(t.coming);
      }
    },
    over() {
      stop();
      document.removeEventListener('visibilitychange', patience);
    },
  };
}

/** A building that is known by its number and its middle. */
const pickAt = (label: string, ehrCode: string, x: number, y: number): AddressPick => ({
  fullAddress: label, shortAddress: label, ehrCode, adsOid: '', koodaadress: '', x, y,
});

/** The address of a building that a link gives only by its place. */
async function nameOf(code: string, signal: AbortSignal): Promise<string> {
  const known = names.places[places.findIndex((p) => p.ehrCode === code)]?.[1];
  if (known || !code) return known ?? t.nameless;
  // asked twice: a phone that is busy drawing the house may let the first answer pass
  const picks = (await searchAddresses(code, fetch, signal)) ?? (await searchAddresses(code, fetch, signal));
  return picks?.find((p) => p.ehrCode === code)?.shortAddress ?? t.nameless;
}

interface Wish {
  /** the buildings at one address, its home first */
  picks: readonly AddressPick[];
  /** looked up when it is not known */
  label?: string;
  /** what a link or a list knows of it already */
  color?: string;
  facts?: Kept['facts'];
  changes?: Kept['changes'];
  trees?: Kept['trees'];
  yard?: Kept['yard'];
  front?: Kept['front'];
  homes?: Kept['homes'];
  rowLeft?: Kept['rowLeft'];
  hand?: Kept['hand'];
  lit?: Kept['lit'];
  words?: Kept['words'];
  /** how it was chosen, for the count */
  way?: 'typed' | 'example' | 'random';
  /** its address was written here, though this is not the first of its buildings that is shown */
  typed?: boolean;
  /** other buildings at the same address, when this is not the first of them that is shown */
  rivals?: readonly AddressPick[];
  /** the link was opened before on this very page of the browser's history, as after a reload */
  again?: boolean;
  /** nobody has seen it yet */
  sealed?: boolean;
  /** what the page knew of its front door before a reload */
  offered?: number | undefined;
  placed?: boolean | undefined;
  inRow?: boolean | undefined;
  /** the short link that it came by */
  short?: string;
  /** described by a link, long or short, whose place is the middle of its house */
  linked?: boolean;
}

/** Whether a sent house was looked at on this page and none has been made since. */
let sentHere = false;
function countShown(own: boolean, { way, again }: Pick<Wish, 'way' | 'again'>): void {
  if (!own) {
    if (!again) count('visited');
    sentHere = true;
  } else if (way) {
    count(way);
    if (sentHere) count('after');
    sentHere = false;
  }
}

/** What lies round a house is waited for this long after its shape; what comes later counts only while the rest is waited for. */
const AROUND_MS = 300;
/** and what was asked for at an address tells of a house up to this many metres from it. */
const NEAR_M = 20;

/** Between two tries for the house of a link. */
const RETRY_MS = 2500;
/** The house of the link in the address bar did not come: it is asked for again when the network or the person is back. */
let missed = false;
/** and by itself this many times more for each link, this long apart */
const MORE = 5;
let more = MORE;
const AGAIN_MS = 10_000;
let unopened = false;
/** A link brought no house to somebody who has just opened it: counted once, whatever the later tries bring. */
function countUnopened(step: 'lost' | 'flat' | 'bare' | 'broken'): void {
  if (unopened || shown || !fresh) return;
  unopened = true;
  count(step);
}
/** What a link was to bring did not come; `there` asks, with the page as it is, whether it would now. The next load ends the tries. */
function giveUp(trouble: string, signal: AbortSignal, there: () => Promise<boolean>): void {
  settle(trouble);
  countUnopened(trouble === t.noWebgl ? 'flat' : trouble === t.noShape ? 'bare' : 'lost');
  const ask = async (): Promise<void> => {
    if (!missed || signal.aborted) return;
    // somebody who reads or types has the page to themselves, and the tries wait
    if (!busy()) {
      if (more-- <= 0) return;
      if (await there().catch(() => false) && !signal.aborted) {
        // it is there, but somebody has begun to read: this try is not used up
        if (busy()) more++;
        else tryAgain();
      }
    }
    if (!signal.aborted) setTimeout(() => void ask(), AGAIN_MS);
  };
  if (missed) setTimeout(() => void ask(), AGAIN_MS);
}
const busy = () => document.hidden || state !== 'empty' || document.querySelector('dialog[open]') !== null;
function tryAgain(): void {
  // not from under somebody who types an address
  if (missed && !busy()) open();
}
window.addEventListener('online', tryAgain);
document.addEventListener('visibilitychange', tryAgain);

/** Which of the picked buildings are on the state's map. */
function onTheMap(near: readonly TileBuilding[], picks: readonly AddressPick[]): { pick: AddressPick; building: TileBuilding }[] {
  const place = ({ x, y }: { x: number; y: number }) => `${String(Math.round(x))} ${String(Math.round(y))}`;
  // a link has the very middle of a building, which may have no number on the state's map
  return picks.flatMap((pick) => {
    const building = matchBuilding(near, pick) ?? near.find((b) => place(b) === place(pick));
    return building ? [{ pick, building }] : [];
  });
}

/** How far round a place its building may have its middle: a home's is that of all the building. */
const marginFor = ({ ehrCode }: AddressPick) => (ehrCode.includes('-') ? HOME_MARGIN_M : undefined);
/** The map's small packed squares for a link, whose place is its house's own middle: they come in half the time. An address may have
 * its largest home further away than they reach. */
const formFor = ({ linked }: Pick<Wish, 'linked'>): TileForm => (linked ? 'v2' : 'v1');

/** Whether `build` would now get what it needs for the house of a link. */
async function comes(wish: Wish, signal: AbortSignal): Promise<boolean> {
  const { picks, hand } = wish;
  const made = hand ? await fetchHandmade(hand, signal, SHAPES_MS) : 'none';
  if (made !== 'none') return made !== null;
  const [first] = picks;
  if (!first) return false;
  const { buildings, whole } = await fetchTileBuildings(first, fetch, signal, marginFor(first), SHAPES_MS, formFor(wish));
  if (onTheMap(buildings, picks).length > 0) return true;
  return whole && (!first.ehrCode || await fetchBuildingData(first.ehrCode, fetch, signal) !== null);
}

/** Shows the first of the wished buildings that has a shape. */
function show(wish: Wish, from: Whose = 'mine', signal = begin(from === 'sent' && wish.sealed, from === 'sent' ? (wish.words ?? {}) : null)): void {
  const began = performance.now();
  missed = false;
  const attempt = (left: number): void => {
    (wish.hand ? buildByHand(wish, wish.hand, signal, from) : build(wish, signal, from)).then(
      (trouble) => {
        if (signal.aborted) return;
        // who opened a link has no other way to ask again
        missed = trouble === t.busy && !wish.way && !shown;
        if (missed && left > 0 && performance.now() - began < SHAPES_MS) setTimeout(() => { if (!signal.aborted) attempt(left - 1); }, RETRY_MS);
        else if (trouble && !wish.way) giveUp(trouble, signal, () => comes(wish, signal));
        else settle(trouble);
      },
      () => { if (!signal.aborted) settle(t.failed); },
    );
  };
  attempt(2);
}

/** What the page knows of the building that has just come into the globe. */
function settleIn({ kept, known: told, byUs = false, isChip = false, from, way, again, short, typed = false, names = null, rivals: others = [], offered: before, placed: put = false, inRow: row = false }:
  Pick<Wish, 'way' | 'again' | 'short' | 'typed' | 'offered' | 'placed' | 'inRow'> & { kept: Kept; known: Known; byUs?: boolean; isChip?: boolean; from: Whose; names?: AbortController | null; rivals?: readonly AddressPick[] }): void {
  // "Back" brings what was sent again, not the page before it
  if (whose === 'sent' && way) leaveSent();
  // and under the first house the empty globe
  else if (way && !shown && !location.hash) history.pushState(standing(), '');
  // another house that is only looked for leaves this one its name
  plate?.abort();
  plate = names;
  whose = from;
  cameBy = short ?? null;
  rivals = others;
  other.hidden = rivals.length < 2;
  shown = kept;
  handmade = byUs;
  chip = isChip;
  offered = before;
  placed = put;
  inRow = row;
  lighting = Array.isArray(kept.lit);
  known = told;
  tellHouse();
  countShown(from !== 'sent', { way, again });
  // one that is on the shelf already is kept up to date there
  const name = nameOnShelf(shown);
  made = typed || (from !== 'sent' && globes().some((g) => g.house === name));
  unasked = typed || way === 'random';
}

/** Puts it into the globe; gives back what went wrong, or nothing. */
async function build({ picks, label: chosen, color: wanted, facts: told = null, changes: wished = NO_CHANGES, trees: real = true, yard, front, homes, rowLeft, lit, hand, words: sent, way, typed = way === 'typed', linked, rivals: same, again, short, offered: before, placed: put, inRow: rowBefore }: Wish, signal: AbortSignal, from: Whose): Promise<string> {
  const [first] = picks;
  if (!first) return t.noAddress;
  const form = formFor({ linked });
  // the register has a home's record under its building; a link is asked for as it always was
  const inRegister = (code: string) => (way || typed ? wholeCode(code) : code);
  const recordOf = (code: string, ms?: number) => fetchBuildingData(inRegister(code), fetch, signal, ms);
  const asked = Promise.all([
    fetchTileBuildings(first, fetch, signal, marginFor(first), SHAPES_MS, form), first.ehrCode && !told ? recordOf(first.ehrCode, REGISTER_MS) : null,
  ]);
  // the front door's side is guessed only for a house chosen here: a sent one stays as it was sent
  let lies = (way || typed) && !wished.door && front === undefined ? askAround(first, fetch, signal) : null;
  const on = await stage;
  if (!on) return t.noWebgl;
  const [tiles, firstRecord] = await asked;
  const near = tiles.buildings;
  const there = onTheMap(near, picks);
  // an address has sheds too, and a hospital its gatehouse: the largest home, else the largest building
  const rank = ({ pick, building: { size } }: (typeof there)[number]) => size[0] * size[2] + (isResidential(pick.adsOid) ? 1e6 : 0);
  there.sort((a, b) => rank(b) - rank(a));
  let main: TileBuilding | null = there[0]?.building ?? null;
  const picked = there[0]?.pick ?? first;
  // it may be in the part that did not come
  if (!main && !tiles.whole) return t.busy;
  // a new house: the register's outline before the nearest roof, which is a shed or a neighbour; only here is it waited for
  let lookedUp = firstRecord;
  let outlined = false;
  if (!main && first.ehrCode) {
    lookedUp ??= await recordOf(first.ehrCode);
    // a link has a number only for a house that the register knew: silence is no reason to show its neighbour instead
    if (!lookedUp && !way && !typed) return t.busy;
    main = fromRegister(first, lookedUp);
    outlined = !!main;
  }
  // the nearest building is not the one whose number is known
  const own = !!main;
  // the address and the plate in a link belong to the building it was sent with, not to one that is only near
  const words = main ? sent : sent && { ...sent, address: '', sign: '' };
  main ??= pickBuilding(near, first);
  if (!main) return t.noShape;
  // the largest home of an address may stand far from the one asked for first
  if (lies && Math.hypot(main.x - first.x, main.y - first.y) > NEAR_M) lies = askAround(main, fetch, signal);
  // a big building's glass reaches further than the tiles asked for first
  const reach = glassRadius(main);
  const number = main.ehr || (own ? picked.ehrCode : '');
  const label = chosen ?? (words?.address || undefined);
  // the house does not wait for its address: that comes on the plate when it is found
  const names = new AbortController();
  const looked = label === undefined ? nameOf(number, names.signal) : null;
  // the link keeps for good what is drawn now, so a register that did not answer is asked once more
  const [wide, record, map] = await Promise.all([
    reach > EDGE_MARGIN_M ? fetchTileBuildings(main, fetch, signal, reach, linked ? SHAPES_MS : undefined, form) : tiles,
    told || !number ? null : (inRegister(number) === inRegister(first.ehrCode) && lookedUp) || recordOf(number, REGISTER_MS),
    real ? fetchMap(main, reach, signal, TREES_MS) : null,
    lies && Promise.race([lies.whole, new Promise((done) => { setTimeout(done, AROUND_MS); })]),
  ]);
  if (signal.aborted) {
    names.abort();
    return '';
  }
  // without its further neighbours if those do not come
  const { buildings: around, beside } = wide.whole ? wide : tiles;
  const trees = map && readTrees(map.data, map.width, main, [main, ...around, ...beside]);
  const facts = told ?? readFacts(record);
  // the register does not know a house's colours: one that nobody has painted gets its own, which its link then keeps
  const usual = ownColours(main.ehr || main.etak, facts);
  const color = wanted ?? usual.color;
  const dressed = wanted ? wished : { ...wished, style: { ...wished.style, paint: wished.style.paint ?? usual.paint } };
  // only a house chosen here has a record: a sent one stays as it was sent
  const chosenHere = way || typed;
  const counted = homes ?? (chosenHere ? homesIn(record, main.ehr) ?? undefined : undefined);
  const stands = await on.show({
    main, all: around, label: words?.sign || (label ?? ''), facts, color, changes: dressed, areas: record && readAreas(record), trees, gift: from !== 'mine', ...(yard && { yard }),
    ...(front !== undefined && { front }), ...(counted && { homes: counted }), ...(rowLeft && { rowLeft }), ...(lit && { lit }), guess: lies && { around: lies.now(), address: picked.shortAddress },
  }, signal);
  if (signal.aborted) {
    names.abort();
    return '';
  }
  // the link says no more than it has to: most houses are found by their middle alone
  const [x, y] = [Math.round(main.x), Math.round(main.y)];
  const by = pickBuilding(around, { ehrCode: '', adsOid: '', x, y });
  const code = main.ehr && by?.ehr === main.ehr && by.etak === main.etak ? '' : number;
  // the address as it was chosen: looked up by its building it may come out as another one of the same house
  const together = words ?? (label && label !== t.nameless ? { address: label } : undefined);
  settleIn({
    kept: { code, x, y, color, facts, changes: stands.changes, ...(real && (trees ?? (!way && !typed)) && { trees: true }), ...(yard && { yard }), ...(stands.front !== undefined && { front: stands.front }), ...(stands.homes && { homes: stands.homes }), ...(stands.rowLeft && { rowLeft: stands.rowLeft }), ...(lit && { lit }), ...(hand && { hand }), ...(together && { words: together }) },
    known: { main, number, outlined, trees: trees && trees.length > 0, record: outlined ? lookedUp : record, asking: false },
    from, way, again, short, typed, names, rivals: same ?? there.map(({ pick }) => pick), offered: lies ? stands.front : before, // the sender may only have been offered that door, and who lives there knows better
    placed: put ?? (from !== 'sent' && wished.door !== null),
    inRow: rowBefore ?? (homes !== undefined || (!!chosenHere && isRow(record))),
  });
  showStyle();
  addressed = label ?? '';
  if (label !== undefined) namePlate();
  naming = Promise.resolve(looked).then((name) => {
    if (name === null) return;
    if (names.signal.aborted) return;
    addressed = name;
    namePlate();
    // a picture made before the plate had its address
    if (sheet.open) void makePicture();
  });
  return '';
}

/** Puts a building that was made by hand into the globe: nothing is asked of the state, and the rest of its link goes on as it came. */
async function buildByHand(wish: Wish, hand: string, signal: AbortSignal, from: Whose): Promise<string> {
  const { picks: [first], color = '', facts = null, changes = NO_CHANGES, trees, yard, front, homes, rowLeft, lit, words, again, short, inRow: row = homes !== undefined } = wish;
  if (!first) return t.noAddress;
  const [on, made] = await Promise.all([stage, fetchHandmade(hand, signal, SHAPES_MS)]);
  if (!on) return t.noWebgl;
  if (!made) return t.busy;
  if (made === 'none') return build(wish, signal, from);
  const { ehrCode: code, x, y } = first;
  const main = shapeOf(made, x, y);
  const address = words?.address ?? t.nameless;
  await on.show({ main, all: [main], label: words?.sign ?? address, facts: facts ?? NO_FACTS, color, changes, hand: made, gift: from !== 'mine', ...(yard && { yard }) }, signal);
  if (signal.aborted) return '';
  settleIn({ kept: { code, x, y, color, facts, changes, trees, yard, front, homes, rowLeft, lit, hand, words }, known: { main, number: made.ehr ?? '', outlined: false, trees: null, record: null, asking: false }, byUs: true, isChip: made.what === 'chip', from, again, short, inRow: row });
  addressed = address;
  namePlate();
  naming = Promise.resolve();
  return '';
}

/** Opens the globe that a link describes; false when it describes none. */
function open(): boolean {
  const short = cutOff(bare(location.hash));
  const kept = isShort(short) ? null : fromLink(location.hash, paints);
  if (!kept && !isShort(short)) return false;
  for (const d of [search, about, sheet, signing, keeping]) d.close();
  clearTimeout(writing);
  // a sheet tells later that it was closed, and the address bar has the new link by then
  signed = false;
  const before = noted<{ mine?: boolean; back?: boolean; sealed?: boolean; offered?: number; placed?: boolean; sure?: boolean; inRow?: boolean }>();
  const from = before?.back ? 'mended' : before?.mine ? 'mine' : 'sent';
  const how = { again: before !== null, sealed: !before || before.sealed === true, offered: before?.offered,
    // of a sent house an older page said that its door is placed when the sender had only been offered it
    placed: from === 'sent' ? before?.sure : before?.placed, inRow: before?.inRow };
  const wished = ({ code, x, y, trees = false, ...rest }: Kept): Wish => ({ picks: [pickAt('', code, x, y)], ...rest, trees, ...how, linked: true });
  if (kept) show(wished(kept), from);
  else void openShort(short, from, how.sealed, wished);
  return true;
}
/** Fetches what a short link opens, in the storm that the house then comes out of. */
async function openShort(short: string, from: Whose, sealed: boolean, wished: (kept: Kept) => Wish): Promise<void> {
  const sent = from === 'sent';
  const signal = begin(sent && sealed, sent ? {} : null, true);
  const began = performance.now();
  missed = false;
  let answer = await lengthen(short, signal, SHAPES_MS);
  for (let left = 2; answer === 'down' && left > 0 && !signal.aborted && performance.now() - began < SHAPES_MS; left--) {
    await new Promise((done) => { setTimeout(done, RETRY_MS); });
    if (!signal.aborted) answer = await lengthen(short, signal, SHAPES_MS);
  }
  if (signal.aborted) return;
  // the globe that stays when this one does not open has its own words
  if (shown) unread = false;
  if (answer === 'down') {
    missed = !shown;
    giveUp(t.busy, signal, async () => await lengthen(short, signal, SHAPES_MS) !== 'down');
    return;
  }
  const kept = answer === 'gone' ? null : fromLink(answer.text, paints);
  if (!kept) {
    coming = null;
    settle(t.badLink);
    countUnopened('broken');
    return;
  }
  unread = false;
  if (sent) coming = kept.words ?? {};
  showLetter();
  show({ ...wished(kept), short }, from, signal);
}
/** Whether a step back only closed a panel or a dialog: the page then does not hear of it (@khelias/ui/back). */
let onlyClosed = false;
window.addEventListener('popstate', () => { onlyClosed = true; }, { capture: true });
// it listens from here on: after the line above and before the page's own. Chromium asks them in this order, Safari those that capture first
wireRoomsMenu();
window.addEventListener('hashchange', () => {
  // the house may have been put right or named there, and the entry below still has its link from before
  if (onlyClosed) {
    keep({});
    return;
  }
  more = MORE;
  if (!open()) refuse();
});
window.addEventListener('popstate', () => {
  onlyClosed = false;
  // the same link may be a sent globe and the one that somebody made theirs, and then no other event tells of the step
  const { mine = false } = (history.state ?? {}) as { mine?: boolean };
  if (shown && location.hash === linkOf(shown) && (state === 'busy' || mine !== (whose !== 'sent'))) open();
});
/** "Back" to before the first house: the page begins anew, but not into the browser's own page for no network. */
function startOver(): void {
  // nothing that is on its way may write its link here
  load?.abort();
  clearTimeout(writing);
  signed = false;
  fetch('./', { method: 'HEAD' }).then(
    () => { if (!location.hash) location.reload(); },
    () => { if (!location.hash) settle(t.busy); },
  );
}
/** The link in the address bar is not a whole one of ours. */
function refuse(): void {
  if (load && !location.hash) startOver();
  else if (shown) keep({});
  else if (location.hash.length > 1) {
    tell(t.badLink);
    countUnopened('broken');
  }
}

// ---- a page that was left open ----

// A phone brings it back as it was, days later too. A newer one is loaded then: the address bar and the history keep the house. Not
// from under somebody who types or puts the house right, nor while a house of their own is on its way.
watchForNewer(document, window, fetch, () => state !== 'busy' && state !== 'edit' && !document.querySelector('dialog[open]'), () => { location.reload(); });

// ---- the phone ----

/** Whether the phone turned out to move, and whether anybody still has to be told what that is for. */
let moves = false;
let hinted = false;
function hint(): void {
  if (!moves || hinted || status.textContent || state !== 'shown') return;
  hinted = true;
  say(status, t.shakePhone);
}

const phone = inApp ? { ask: () => Promise.resolve() } : watchPhone(
  ({ x, y }, dt) => { globe?.push(x, y, dt); },
  (strength, { x, y }) => {
    if (state === 'edit') return;
    hinted = true;
    globe?.shake(strength * 0.6, Math.sign(x), Math.sign(y));
    shaken();
    held?.shaken(true);
  },
  () => {
    moves = true;
    if (held && status.textContent === t.what) tell(t.whatPhone);
    hint();
  },
);

function shaken(): void {
  host.dataset.shaken = String(Number(host.dataset.shaken ?? 0) + 1);
}
async function swing(): Promise<void> {
  // an iPhone's own question comes first, or it would lie over what the shake is for
  held?.touched();
  await phone.ask();
  held?.shaken(false);
  if (!globe) return;
  globe.swing();
  shaken();
}
tapped('[data-shake]', () => { void swing(); });
need<HTMLElement>('.bottom').addEventListener('click', (e) => {
  if (state !== 'visit' || performance.now() - cameOut > MEANT_MS) return;
  e.stopPropagation();
  void swing();
}, true);

// ---- a tap on the globe: it is shaken, or the house is put right; a drag turns it ----

let part = 'walls';
/** What a tap on the house does in each part of the panel, and what is said where it cannot. */
type Repair = (house: Parameters<typeof toggleWindow>[0] & Parameters<typeof toggleOpen>[0], now: Changes, spot: Touch) => Changes | null;
const repairs = new Map<string, { fix: Repair; not: string }>([
  ['open', { fix: (house, now, spot) => toggleOpen(house, now, spot, globe?.guessed()), not: t.noOpen }],
]);
function turnToPart(next: string): void {
  part = next;
  all('[data-tab]').forEach((o) => { o.setAttribute('aria-pressed', String(o.dataset.tab === part)); });
  all('[data-part]').forEach((o) => { o.hidden = o.dataset.part !== part; });
  said.textContent = '';
  pickDoor();
}
tapped('[data-tab]', (b) => { turnToPart(b.dataset.tab ?? ''); });
/** An ordinary house that stands in for one made by hand becomes this one for good when somebody takes it: its changes are what is
 * sent from then on, also when the other comes into the store. */
function dropName(): void {
  if (!shown?.hand || handmade) return;
  if (made) forget(nameOnShelf(shown));
  keep({ hand: undefined });
}
function putRight(): void {
  // most houses have no lower roof to open
  const none = !globe?.low().length;
  need<HTMLElement>('[data-tab="open"]').hidden = none;
  const flat = !globe?.roomy();
  need<HTMLElement>('[data-tab="yard"]').hidden = flat;
  if ((none && part === 'open') || (flat && part === 'yard')) turnToPart('walls');
  turnTo('edit');
  pickDoor();
}
tapped('[data-edit]', putRight);
/** What was sent stays in the browser's history under what comes in its place. */
function leaveSent(): void {
  if (shown) history.pushState(standing(), '', location.href);
}
/** A sent house becomes the person's own; its sender's words do not go on with it. */
function takeOver(as: Whose): void {
  if (!shown) return;
  // the panel's own entry goes over theirs, not over what was sent
  const editing = closing;
  editing?.();
  leaveSent();
  whose = as;
  // the house keeps the name that it came with
  const { address, sign } = shown.words ?? {};
  keep({ words: { ...(address && { address }), ...(sign && { sign }) } });
  if (editing) closing = openLayer(putAway);
  tell('');
}
tapped('[data-adopt]', putRight);
/** One that was made by hand is sent on with the person's own words. */
tapped('[data-pass]', () => {
  made = true;
  takeOver('mine');
  turnTo('shown');
  share();
});
tapped('[data-other]', () => {
  const [now, next, ...others] = rivals;
  if (!now || !next) return;
  // the wrong one is not theirs, but what they have put on the plate is
  if (shown && made) forget(nameOnShelf(shown));
  const own = shown?.words?.sign;
  show({ picks: [next], label: next.shortAddress, rivals: [next, ...others, now], typed: made, ...(own && { words: { address: next.shortAddress, sign: own } }) });
});
function putAway(): void {
  said.textContent = '';
  turnTo(rest());
  pickDoor();
}
tapped('[data-done]', putAway);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && state === 'edit' && !document.querySelector('dialog[open]')) putAway(); });

tapped('[data-less-door]', () => {
  const fittings = globe?.fittings();
  const changes = shown && fittings && removeDoor(byHand(fittings, shown.changes), shown.changes, picked);
  if (!changes) return;
  said.textContent = '';
  picked = 0;
  change(changes);
  pickDoor();
});
/** The house as a touch put it right, or why it could not. */
function repaired(changes: Changes | null, not: string): void {
  if (!changes) {
    say(said, not);
    return;
  }
  said.textContent = '';
  change(changes);
}
/** A touch while the doors are put right: the first one says where the front door is, then, as with the windows, a bare wall gets
 * one more. A door is picked by it, and one that is too near for another beside it comes to the touch. In a row house a touch on
 * another home, or on its door, says that this one is one's own. */
function tapDoor(there: House['fittings'], now: Changes, spot: Touch | null): void {
  const fittings = byHand(there, now);
  const which = spot && doorUnderTouch(there, spot);
  const { row, doors: [own] } = there;
  const theirs = which !== null && which >= fittings.doors.length ? there.doors[which] : null;
  const another = theirs ?? (which === null && spot?.wall && row && own && sideOfWall(spot) === row.side && homeAt(row, spot) !== homeAt(row, own) ? spot : null);
  if (another) {
    const changes = moveDoor(fittings, now, another);
    if (changes) {
      placed = true;
      picked = 0;
    }
    repaired(changes, t.noDoor);
    return;
  }
  if (which !== null) {
    said.textContent = '';
    // a touch on the offered door says that it is right
    if (!placed) {
      placed = true;
      keep({});
      showDoors();
    }
    if (which !== picked) pickDoor(which);
    return;
  }
  if (!spot?.wall) {
    say(said, t.missed);
    return;
  }
  // the only door goes to where somebody says it is, from another side too
  const moves = doorBeside(fittings, spot) ?? (!placed && doorCount(fittings) === 1 && now.doors.length === 0 ? 0 : null);
  const changes = moves === null ? addDoor(fittings, now, spot, pickedLook()) : moveDoor(fittings, now, spot, moves);
  if (changes) {
    // the last one, unless it became the front door
    picked = moves ?? (changes.doors === now.doors ? 0 : changes.doors.length);
    placed = true;
  }
  repaired(changes, moves === null && doorCount(fittings) > MOST_DOORS ? t.enoughDoors : t.noDoor);
}
/** A touch while the windows are put right: one is picked by it, and a bare wall gets one more, which is picked too. */
function tapPane(fittings: House['fittings'], now: Changes, spot: Touch): void {
  const window = touched(fittings.windows, spot, fittings.kind);
  if (window) {
    said.textContent = '';
    pickPane(window);
    return;
  }
  const changes = toggleWindow(fittings, now, spot);
  repaired(changes, t.noWindow);
  if (changes) pickPane(globe?.fittings()?.windows.find((w) => !fittings.windows.some((o) => same(o, w, 0.3, 0.6))) ?? null);
}
function tapHouse(x: number, y: number): void {
  const fittings = globe?.fittings();
  if (!globe || !fittings || !shown) return;
  const spot = globe.touch(x, y);
  if (part === 'door') {
    tapDoor(fittings, shown.changes, spot);
    return;
  }
  if (part === 'windows' && lighting) {
    tapWindow(fittings, spot);
    return;
  }
  if (part === 'windows' && spot?.wall) {
    tapPane(fittings, shown.changes, spot);
    return;
  }
  const repair = repairs.get(part);
  if (!repair && part !== 'windows') return;
  // a roof is touched to open what is under it, everything else is on a wall
  if (!spot?.wall && part !== 'open') {
    say(said, t.missed);
    return;
  }
  if (repair) repaired(spot && repair.fix({ ...fittings, low: globe.low() }, shown.changes, spot), repair.not);
}

let down: { x: number; y: number; at: number } | null = null;
host.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, at: e.timeStamp }; });
host.addEventListener('click', (e) => {
  if (!down || e.timeStamp - down.at > 500 || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10) return;
  if (!globe) {
    // a sent one remembers the tap until it is there
    if (held) void swing();
    return;
  }
  if (state === 'edit') {
    tapHouse(e.clientX, e.clientY);
    return;
  }
  if (state === 'busy') return;
  const on = globe.part(e.clientX, e.clientY);
  if (on === 'plate' && state === 'shown') openSign();
  else if (on === 'plate' && state === 'empty') openSearch();
  else if (on) void swing();
});

// ---- the link ----

/** Whether there is a sheet of the phone's own to offer it to, as there is none in Messenger. */
const hasSheet = (what: ShareData) => matchMedia('(pointer: coarse)').matches && typeof navigator.canShare === 'function' && navigator.canShare(what);
const iphone = CSS.supports('-webkit-touch-callout', 'none');
/** The globe's own link, and the short one for it once the server keeps it. */
let ready: { link: string; short: string | null } | null = null;
/** Has the short link made for what is in the globe now, before it is asked for: an iPhone copies only in the very moment of the tap. */
function makeReady(): void {
  if (!shown) return;
  const link = toLink(shown, paints);
  if (ready?.link === link) return;
  const now = ready = { link, short: null as string | null };
  void shorten(link).then((short) => {
    now.short = short;
    // the next time it is asked for it is tried again
    if (!short && ready === now) ready = null;
  });
}

/** Offers it to the phone's own sheet: taken, closed again, too long after the tap, or no sheet to offer it to. */
async function offer(what: ShareData): Promise<'taken' | 'closed' | 'late' | 'none'> {
  if (!hasSheet(what)) return 'none';
  try {
    await navigator.share(what);
    return 'taken';
  } catch (e) {
    const why = e instanceof DOMException ? e.name : '';
    return why === 'AbortError' ? 'closed' : why === 'NotAllowedError' ? 'late' : 'none';
  }
}

/** Puts it on the clipboard, in an app's own browser that keeps the new way shut by the old one. */
async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const field = Object.assign(document.createElement('textarea'), { value: text, readOnly: true, className: 'copied' });
    const before = document.activeElement;
    // in the open sheet: nothing outside it can be selected
    sheet.append(field);
    field.focus({ preventScroll: true });
    // an iPhone selects no other way
    field.setSelectionRange(0, text.length);
    const copied = document.execCommand('copy');
    field.remove();
    if (before instanceof HTMLElement) before.focus({ preventScroll: true });
    return copied;
  }
}

tapped('[data-send]', () => {
  if (!shown) return;
  keep({});
  const link = toLink(shown, paints);
  const short = ready?.link === link ? ready.short : null;
  const url = new URL(short ? `#${short}` : link, location.href).href;
  const sent = () => {
    count(whose === 'mended' ? 'back' : 'sent');
    if (!short) count('long');
    if (offered !== undefined) count(shown?.front === offered ? 'front' : 'turned');
    offered = undefined;
    // nor is it told again after a reload
    keep({});
  };
  // "Copy" in an iPhone's sheet leaves out a link that stands beside a text
  void offer({ title: t.shareText, url, ...(iphone ? {} : { text: [greeting(), t.sendText].filter(Boolean).join(' ') }) }).then(async (went) => {
    if (went === 'taken') {
      sent();
      sendName.textContent = t.sendMore;
      wentTo.textContent = '';
    }
    if (went === 'taken' || went === 'closed') return;
    const copied = await copy(url);
    // nothing has been sent yet
    wentTo.textContent = copied ? t.copied : t.notCopied;
    if (copied) sent();
  });
});
/** What is written goes into the link; not at every letter, since a browser refuses an address bar that changes too often. */
const write = () => {
  if (shown) shown = { ...shown, words: { ...shown.words, from: by.value, words: note.value } };
  // what was copied before is not this
  wentTo.textContent = '';
  clearTimeout(writing);
  writing = window.setTimeout(() => {
    keep({});
    writing = window.setTimeout(makeReady, 400);
  }, 400);
};
for (const field of [by, note]) {
  field.addEventListener('input', write);
  field.addEventListener('change', makeReady);
  field.addEventListener('keydown', (e) => { if (e.key === 'Enter') field.blur(); });
}

// ---- the picture for a phone's or a computer's own screen ----

let asked = 0;
let wallpaper: Made | null = null;
/** The screen's own pixels, a phone's always upright. */
function screenSize(): [number, number] {
  const sharp = Math.min(window.devicePixelRatio || 1, 3840 / Math.max(screen.width, screen.height));
  const [w, h] = [screen.width, screen.height].map((n) => Math.round(n * sharp)) as [number, number];
  return Math.min(screen.width, screen.height) < 600 ? [Math.min(w, h), Math.max(w, h)] : [w, h];
}
/** Lets the page show what was tapped before a drawing holds it up. */
const painted = () => new Promise((done) => { requestAnimationFrame(() => { setTimeout(done, 0); }); });
/** A picture that was made: its file, and an address for as long as it is shown. */
interface Made { file: File; url: string }
/** Makes one of the globe as it stands, with the sender's words if it is theirs; `where` shows it. */
async function makeFile(where: HTMLElement, letter: Letter | null = null): Promise<Made | null> {
  const [w, h] = screenSize();
  where.style.aspectRatio = `${String(w)} / ${String(h)}`;
  where.classList.toggle('across', w > h);
  await painted();
  const blob = await globe?.picture(w, h, letter);
  if (!blob) return null;
  // in an app's own browser a long press may not know what a blob is
  const url = lost ? await new Promise<string>((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => { done(reader.result as string); };
    reader.onerror = fail;
    reader.readAsDataURL(blob);
  }) : URL.createObjectURL(blob);
  return { file: new File([blob], t.file, { type: blob.type }), url };
}
function showFile(where: HTMLElement, { url }: Made): void {
  const img = new Image();
  img.src = url;
  img.alt = '';
  where.replaceChildren(img);
}
/** Gives it to the phone or the computer: as `offer` says, or a download; none where neither can be done. */
async function giveFile({ file, url }: Made): Promise<'taken' | 'closed' | 'late' | 'loaded' | 'none'> {
  // an iPhone keeps a picture from its share sheet, where a download would end up among the files; Android's sheet cannot keep one
  const went = iphone ? await offer({ files: [file] }) : 'none';
  if (went === 'closed' || went === 'late') return went;
  if (went === 'none') {
    if (lost) return 'none';
    Object.assign(document.createElement('a'), { href: url, download: file.name }).click();
  }
  count('saved');
  return went === 'taken' ? went : 'loaded';
}

function dropPicture(): void {
  if (wallpaper) URL.revokeObjectURL(wallpaper.url);
  wallpaper = null;
  framed.replaceChildren();
  save.disabled = true;
}
async function makePicture(): Promise<void> {
  const turn = ++asked;
  const made = await makeFile(framed).catch(() => null);
  if (!sheet.open || turn !== asked) {
    if (made) URL.revokeObjectURL(made.url);
    return;
  }
  if (!made) {
    given.textContent = t.noPicture;
    return;
  }
  dropPicture();
  wallpaper = made;
  showFile(framed, made);
  save.disabled = false;
}
function share(): void {
  given.textContent = wentTo.textContent = '';
  sendName.textContent = hasSheet({ url: location.href }) ? t.send : t.copy;
  by.value = shown?.words?.from ?? by.value;
  note.value = shown?.words?.words ?? note.value;
  note.placeholder = greeting() || t.wordsHint;
  write();
  makeReady();
  sheet.showModal();
  void makePicture();
}
tapped('[data-share]', share);
sheet.addEventListener('close', dropPicture);
save.addEventListener('click', () => {
  if (!wallpaper) return;
  void giveFile(wallpaper).then((went) => {
    if (went !== 'closed') given.textContent = went === 'none' || went === 'late' ? t.keepHere : t.saveHint;
  });
});

// who got a globe keeps its picture by one button; where that cannot be done the picture itself is shown, and what to do with it
let keepsake: Made | null = null;
const NAMED_MS = 1500;
tapped('[data-keep]', (b) => {
  b.disabled = true;
  const words = letter() && { words: cardWords.textContent, from: cardFrom.textContent };
  const house = known;
  /** another globe may be on its way by the time this one's picture is there */
  const still = () => state === 'visit' && known === house;
  // the plate may still wait for its address
  void Promise.race([naming, new Promise((done) => { setTimeout(done, NAMED_MS); })]).then(() => (still() ? makeFile(kept, words) : null)).catch(() => null).then(async (made) => {
    b.disabled = false;
    if (!still()) {
      if (made) URL.revokeObjectURL(made.url);
      return;
    }
    if (!made) {
      say(status, t.noPicture);
      return;
    }
    if (keepsake) URL.revokeObjectURL(keepsake.url);
    keepsake = made;
    const went = await giveFile(made);
    // an iPhone's own sheet has said what became of it
    if (went === 'loaded') say(status, t.kept);
    if (went !== 'none' && went !== 'late') return;
    showFile(kept, made);
    // one that took too long to make has to be asked for by another tap
    keepNow.hidden = went === 'none';
    keepSaid.textContent = went === 'none' ? t.keepHere : '';
    keeping.showModal();
  });
});
keeping.addEventListener('close', () => {
  if (keepsake) URL.revokeObjectURL(keepsake.url);
  keepsake = null;
  kept.replaceChildren();
});
keepNow.addEventListener('click', () => {
  if (keepsake) void giveFile(keepsake).then((went) => { keepSaid.textContent = { loaded: t.kept, taken: '', closed: '', late: t.keepHere, none: t.keepHere }[went]; });
});

// ---- the sheets ----

/** For an address, or for one of the person's own globes: then no keyboard comes over them. */
function openSearch(own = false): void {
  input.value = '';
  closeList();
  found.textContent = '';
  showMine();
  search.showModal();
  ((own && document.querySelector<HTMLElement>('[data-made] button')) || input).focus();
}
tapped('[data-open]', (b) => {
  if (b.dataset.open === 'search' || b.dataset.open === 'mine') openSearch(b.dataset.open === 'mine');
  else if (b.dataset.open === 'sign') openSign();
  else {
    about.showModal();
    tellHouse();
  }
});
tapped('[data-close]', (b) => { b.closest('dialog')?.close(); });
[search, about, sheet, signing, keeping].forEach((d) => {
  // a tap beside the sheet, not one that only ended there
  const beside = (e: MouseEvent) => {
    const { left, right, top, bottom } = d.getBoundingClientRect();
    return e.target === d && (e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom);
  };
  let began = false;
  d.addEventListener('pointerdown', (e) => { began = beside(e); });
  d.addEventListener('click', (e) => { if (began && beside(e)) d.close(); });
  backCloses(d);
});
search.addEventListener('close', () => { closeList(); });

// ---- the plate ----

/** Writes on the plate what its maker has put there, else the address. */
function namePlate(): void {
  const label = shown?.words?.sign || addressed;
  globe?.name(label);
  host.dataset.shown = label;
  // what an emptied plate goes back to
  sign.placeholder = addressed;
}
function openSign(): void {
  if (!shown) return;
  sign.value = shown.words?.sign || addressed;
  signing.showModal();
  sign.focus();
  sign.select();
}
sign.addEventListener('input', () => {
  if (!shown) return;
  const text = clean(sign.value, LONGEST.sign);
  // a name makes the globe theirs, and does not say that it is the right building
  made = signed = true;
  // an empty one is not in the link
  shown = { ...shown, words: { ...shown.words, sign: text === addressed ? '' : text } };
  namePlate();
  // not at every letter: a browser refuses an address bar that changes too often
  clearTimeout(writing);
  writing = window.setTimeout(keepSign, 400);
});
function keepSign(): void {
  clearTimeout(writing);
  if (signed) keep({});
  signed = false;
}
signing.addEventListener('close', keepSign);
need<HTMLFormElement>('[data-sign-form]').addEventListener('submit', (e) => {
  e.preventDefault();
  signing.close();
});

// ---- what is known of the house ----

/** What the state says of the house in the globe. */
interface Known {
  main: TileBuilding;
  /** its number in the register, or nothing */
  number: string;
  /** its shape is the register's outline, not the state's 3D map's */
  outlined: boolean;
  /** the height map shows some around it; null when that is not known */
  trees: boolean | null;
  /** the register's record; null as long as it is not asked for or does not answer */
  record: EhrBuildingPayload | null;
  /** it is on its way */
  asking: boolean;
}
let known: Known | null = null;
const metres = (m: number) => m.toLocaleString(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const drawing = need<HTMLCanvasElement>('[data-bare]');
let drawn: { main: TileBuilding; quarter: number } | null = null;

/** Fills in the box with what is known, once it is open; a house that is still under the snow is not told of. The register, which nobody
 * asked for a sent house, is asked now. */
function tellHouse(): void {
  const house = state === 'sent' || state === 'busy' ? null : known;
  const hand = handmade && state !== 'sent' && state !== 'busy';
  need<HTMLElement>('[data-any]').hidden = !!house;
  const byUs = need<HTMLElement>('[data-by-hand]');
  const [what, rest] = chip ? t.aboutChip : t.aboutByHand;
  byUs.hidden = !hand;
  byUs.replaceChildren(Object.assign(document.createElement('strong'), { textContent: what }), ` ${rest}`);
  need<HTMLElement>('[data-usual]').hidden = hand;
  // our own shape of it is not the state's
  all('[data-from-map]').forEach((el) => { el.hidden = hand; });
  need<HTMLElement>('[data-house]').hidden = !house || (hand && !house.number);
  if (!house || !about.open) return;
  const { main, number, outlined, trees, record } = house;
  const write = (waits: boolean, down = false) => {
    const recorded = readRecord(house.record);
    const { year, floors, walls, roof, base } = recorded;
    const [w, h, d] = main.size;
    const said: Record<keyof typeof t.facts, string | null> = {
      year: year ? String(year) : null, floors: floors ? String(floors) : null, walls, roof, base: base ? `${base.toLocaleString(language, { maximumFractionDigits: 0 })} m²` : null,
      // the map does not have a house that is drawn from its outline
      size: outlined ? null : `${metres(Math.max(w, d))} × ${metres(Math.min(w, d))} m`, height: outlined ? null : `${metres(h)} m`,
      trees: trees === null ? null : trees ? t.someTrees : t.noTrees,
    };
    for (const [what, value] of Object.entries(said)) {
      const at = need<HTMLElement>(`[data-fact="${what}"]`);
      const inOurs = value && (what === 'walls' || what === 'roof') ? told(value) : value;
      // a term that has no translation here stays the register's own
      if (value && !inOurs) at.lang = 'et';
      else at.removeAttribute('lang');
      at.textContent = inOurs ?? value ?? (waits && what in recorded ? '…' : t.unknown);
      at.classList.toggle('unknown', !value);
    }
    need<HTMLElement>('[data-register]').textContent = down ? t.registerDown : '';
  };
  need<HTMLElement>('[data-shape]').textContent = outlined ? t.outline : t.bare;
  // the side with the door, also where that was moved by hand
  const quarter = turnOf(main, shown?.changes.door ?? null, shown?.front);
  if (!hand && (drawn?.main !== main || drawn.quarter !== quarter)) {
    const now = (drawn = { main, quarter });
    const ctx = drawing.getContext('2d');
    ctx?.clearRect(0, 0, drawing.width, drawing.height);
    void painted().then(() => {
      if (drawn === now) ctx?.putImageData(new ImageData(drawBare(main, quarter, drawing.width, drawing.height), drawing.width), 0, 0);
    });
  }
  write(!record && !!number);
  if (record || !number || house.asking) return;
  house.asking = true;
  void fetchBuildingData(wholeCode(number)).then((answer) => {
    Object.assign(house, { record: answer, asking: false });
    if (known === house) write(false, !answer);
  });
}

// ---- the globes made here before ----

const mine = need<HTMLElement>('[data-mine]');
/** Lists them where an address is asked for. */
function showMine(): void {
  const all = globes();
  mine.hidden = need<HTMLElement>('[data-has-mine]').hidden = all.length === 0;
  need<HTMLElement>('[data-made]').replaceChildren(...all.map(({ house, label, link, placed, offered, inRow }) => {
    const [row, go, away] = [document.createElement('li'), document.createElement('button'), document.createElement('button')];
    go.type = away.type = 'button';
    go.textContent = label;
    go.addEventListener('click', () => {
      void phone.ask();
      history.pushState({ mine: true, back: false, sealed: false, placed, offered, inRow }, '', link);
      if (!open()) refuse();
    });
    away.className = 'cross';
    away.textContent = '×';
    away.setAttribute('aria-label', `${t.forget} ${label}`);
    away.addEventListener('click', () => {
      forget(house);
      // the one in the globe does not come back by itself
      if (shown && nameOnShelf(shown) === house) made = false;
      showMine();
      input.focus();
    });
    row.append(go, away);
    return row;
  }));
}
showMine();

/** Every way to a new house goes through here, and is a tap: the moment an iPhone lets the page ask about movement. */
function choose(wish: Wish): void {
  void phone.ask();
  search.close();
  show(wish);
}

tapped('[data-place]', (b) => {
  const p = places[Number(b.dataset.place)];
  const label = names.places[Number(b.dataset.place)]?.[1];
  if (!p || !label) return;
  choose({ picks: [pickAt(label, p.ehrCode, p.x, p.y)], label, color: p.color, changes: { ...NO_CHANGES, style: p.style }, way: 'example' });
});

tapped('[data-random]', () => {
  void phone.ask();
  search.close();
  const signal = begin();
  void anyHome(fetch, signal).then((home) => {
    if (signal.aborted) return;
    if (home) show({ picks: [home], label: home.shortAddress, way: 'random' });
    else settle(t.searchDown);
  });
});

// ---- the address field ----

/** One entry per address: its buildings, the home before the sheds as the search gives them. */
let hits: AddressPick[][] = [];
let active = -1;
let typing: AbortController | null = null;
let timer = 0;

function closeList(): void {
  typing?.abort();
  clearTimeout(timer);
  hits = [];
  active = -1;
  list.hidden = true;
  examples.hidden = input.value !== '';
  list.replaceChildren();
  input.setAttribute('aria-expanded', 'false');
  input.removeAttribute('aria-activedescendant');
}

function take(picks: AddressPick[] | undefined): void {
  if (picks?.[0]) choose({ picks, label: picks[0].shortAddress, way: 'typed' });
}

function mark(i: number): void {
  active = i;
  [...list.children].forEach((li, k) => { li.setAttribute('aria-selected', String(k === i)); });
  list.children[i]?.scrollIntoView({ block: 'nearest' });
  if (i >= 0) input.setAttribute('aria-activedescendant', `aadress-${String(i)}`);
  else input.removeAttribute('aria-activedescendant');
}

async function look(): Promise<void> {
  // the one that the typing has put off
  clearTimeout(timer);
  typing?.abort();
  const { signal } = (typing = new AbortController());
  const picks = await searchAddresses(input.value, fetch, signal);
  if (signal.aborted) return;
  closeList();
  if (!picks || picks.length === 0) {
    found.textContent = !picks ? t.searchDown : input.value.trim().length < 3 ? '' : t.noAddress;
    return;
  }
  found.textContent = '';
  const groups = new Map<string, AddressPick[]>();
  for (const p of picks) groups.set(p.fullAddress, [...(groups.get(p.fullAddress) ?? []), p]);
  hits = [...groups.values()];
  list.replaceChildren(
    ...hits.map((group, i) => {
      const li = document.createElement('li');
      li.id = `aadress-${String(i)}`;
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', 'false');
      li.textContent = group[0]?.fullAddress ?? '';
      li.addEventListener('click', () => { take(group); });
      return li;
    }),
  );
  list.hidden = false;
  input.setAttribute('aria-expanded', 'true');
}

input.addEventListener('input', () => {
  // what was found for the text before must not be taken for this one
  closeList();
  found.textContent = '';
  timer = window.setTimeout(() => void look(), 250);
});
input.addEventListener('keydown', (e) => {
  if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && hits.length > 0) {
    e.preventDefault();
    mark((active + (e.key === 'ArrowDown' ? 1 : hits.length + (active < 0 ? 0 : -1))) % hits.length);
  }
});
form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (hits.length > 0) {
    take(hits[Math.max(0, active)]);
    return;
  }
  void look().then(() => { take(hits[0]); });
});

// a reload keeps the site before it
const fresh = performance.getEntriesByType('navigation').every((n) => (n as PerformanceNavigationTiming).type === 'navigate');
const place = fresh && history.state === null && placeOf(location.search, document.referrer);
if (place) count(place);
// the mark goes on with no link
if (location.search) history.replaceState(history.state, '', location.pathname + location.hash);
if (!open()) {
  turnTo('empty');
  tell('');
  refuse();
  if (history.state === null) {
    count('opened');
    history.replaceState(standing(), '');
  }
}
// algus.js takes the globe to the page in the other language: what was written a moment ago may not be in the link yet
need<HTMLAnchorElement>('[data-tongue]').addEventListener('click', () => { if (state === 'shown') keep({}); });
all('a[href^="https://khe.ee"]').forEach((a) => { a.addEventListener('click', () => { count('khe'); }); });
