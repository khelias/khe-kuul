import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PAGES, PATHS, type Copy, type Language } from '../content/copy/index.ts';
import { colours } from '../content/copy/lumekuul.ts';
import { OWN, type Own } from '../src/globe/company.ts';
import { LONGEST } from '../src/globe/words.ts';
import { FRAMES, PAINTS } from '../src/globe/styles.ts';
import { esc } from '../src/layout/escape.ts';

const DRAWN = {
  pen: '<path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z"/><path d="M14.5 6.5l3 3"/>',
  brush: '<path d="M14.5 3.5l6 6-7 4.5-3.5-3.5z"/><path d="M10 10.5c-3 .3-4.5 2-4.7 4.5-.1 1.7-.8 3-2.3 4 3.5 1.5 9.5 1 10.5-5"/>',
  share: '<path d="M12 15V3.5"/><path d="M7.8 7.5L12 3.3l4.2 4.2"/><path d="M5 12v7a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-7"/>',
  picture: '<rect x="6" y="2.8" width="12" height="18.4" rx="2.4"/><path d="M12 7.5v7M9 11.8l3 3 3-3"/>',
  info: '<circle cx="12" cy="12" r="8.8"/><path d="M12 11.2v5M12 7.7v.1"/>',
  lens: '<circle cx="10.8" cy="10.8" r="6.3"/><path d="M15.5 15.5l5 5"/>',
  dice: '<rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M8.5 8.5v.1M15.5 8.5v.1M12 12v.1M8.5 15.5v.1M15.5 15.5v.1" stroke-width="2.4"/>',
  globe: '<circle cx="12" cy="10" r="6.2"/><path d="M7.5 15.5l-1.2 4h11.4l-1.2-4"/><path d="M2.3 7.5v5M21.7 7.5v5"/>',
  house: '<path d="M4 11l8-6.5 8 6.5"/><path d="M6 9.5v10h12v-10"/><path d="M10.5 19.5v-5h3v5"/>',
  cross: '<path d="M6 6l12 12M18 6L6 18"/>',
  minus: '<path d="M6 12h12"/>',
  plus: '<path d="M12 6v12M6 12h12"/>',
  tick: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
} as const;
const icon = (name: keyof typeof DRAWN) => `<svg viewBox="0 0 24 24" aria-hidden="true">${DRAWN[name]}</svg>`;

// small drawings of the kinds, in the order of their names
const rect = (x: number, y: number, w: number, h: number, more = '') => `<rect x="${String(x)}" y="${String(y)}" width="${String(w)}" height="${String(h)}" ${more}/>`;
const FILLED = 'fill="currentColor" stroke="none"';
const WALLS = [
  '<path d="M4 9h24M4 16h24M4 23h24"/>',
  '<path d="M9 4v24M16 4v24M23 4v24"/>',
  `${rect(4, 4.5, 24, 7, 'rx="3.5"')}${rect(4, 12.5, 24, 7, 'rx="3.5"')}${rect(4, 20.5, 24, 7, 'rx="3.5"')}`,
  '<path d="M9 9v.1M17 7v.1M24 12v.1M12 16v.1M20 18v.1M8 23v.1M16 25v.1M25 24v.1" stroke-width="2.6"/>',
  '<path d="M4 10h24M4 16h24M4 22h24M16 4v6M10 10v6M22 10v6M16 16v6M10 22v6M22 22v6"/>',
  '<path d="M4 12l8 2 5-3 11 2M12 14l-1 8 9 1 2-10M4 21l7 1M20 23l1 5M22 19l6 1M17 11l1-7"/>',
];
const leaf = rect(8, 3, 16, 26, 'rx="1"');
const DOORS = [
  `${leaf}${rect(11, 6, 10, 7, FILLED)}<path d="M11 17h4v8h-4zM17 17h4v8h-4z"/>`,
  `${leaf}<path d="M12 3v26M16 3v26M20 3v26"/><path d="M8 8h9M8 24h9" stroke-width="2.4"/>`,
  `${leaf}${rect(11, 6, 10, 15, FILLED)}`,
  `${leaf}${rect(18, 6, 3, 20, FILLED)}<path d="M11.5 11v10"/>`,
  `${rect(5, 3, 22, 26, 'rx="1"')}<path d="M16 3v26"/>${rect(8, 6, 5, 9, FILLED)}${rect(19, 6, 5, 9, FILLED)}`,
];
const WINDOWS = [
  `${rect(7, 3, 18, 26)}<path d="M16 3v26M7 11.7h18M7 20.3h18"/>`,
  `${rect(6, 4, 20, 24)}<path d="M16 12v16M6 12h20"/>`,
  `${rect(3, 7, 26, 18)}<path d="M20.5 7v18"/>`,
  rect(6, 4, 20, 24),
  `${rect(8.5, 7, 15, 18)}<path d="M16 7v18M8.5 16h15"/>`,
  rect(2, 6, 28, 20),
  `${rect(2, 3, 28, 26)}<path d="M16 3v26M5 26l6-6M19 26l6-6"/>`,
];
const YARD: Record<Own, string> = {
  dog: '<path d="M8 13c0-5 3.5-7 8-7s8 2 8 7v4c0 5-3.5 9-8 9s-8-4-8-9z"/><path d="M8 11c-3 0-4 3-3.5 8 1.5 0 3-1 3.5-3M24 11c3 0 4 3 3.5 8-1.5 0-3-1-3.5-3"/><path d="M12.5 14v.1M19.5 14v.1" stroke-width="2.6"/><path d="M14.2 18.5h3.600L16 20.5zM16 20.5v2"/>',
  cat: '<path d="M7 5l5 4c2.5-.7 5.5-.7 8 0l5-4v12c0 5-4 9-9 9s-9-4-9-9z"/><path d="M12.5 15v.1M19.5 15v.1" stroke-width="2.6"/><path d="M14.8 19.3h2.400L16 20.5zM3 18l5 .7M3 22.5l5-1.3M29 18l-5 .7M29 22.5l-5-1.3"/>',
  car: '<path d="M3 21.5v-5l4-1.5 3.5-5.5h9L24 15l5 1.5v5z"/><path d="M8 15h16M15.5 9.5V15"/><circle cx="9.5" cy="22" r="2.8"/><circle cx="22.5" cy="22" r="2.8"/>',
  sledge: '<path d="M3 24.5h20c4 0 6-2.5 6-5.5s-2.5-4-4-3"/><path d="M4 15.5h20M8 15.5v9M19 15.5v9"/>',
};
const MAN = '<circle cx="16" cy="21.5" r="6.5"/><circle cx="16" cy="11" r="4.3"/><path d="M11.5 6.8h9M13 6.8V3h6v3.8M14.5 10.5v.1M17.5 10.5v.1"/>';
/** Buttons to choose a kind by its drawing. */
const choice = (what: 'wall' | 'door' | 'panes', drawings: readonly string[], names: readonly string[]) => drawings.map((d, i) =>
  `<button type="button" data-${what}="${String(i)}" aria-label="${esc(names[i] ?? '')}" aria-pressed="false"><svg viewBox="0 0 32 32" aria-hidden="true">${d}</svg></button>`).join('\n');
const dot = (attr: string, value: string, hex: string, name: string) =>
  `<button type="button" data-${attr}="${value}" aria-label="${esc(name)}" aria-pressed="false"><i style="background:${hex}">${icon('tick')}</i></button>`;

const told = ([what, rest]: readonly [string, string]) => `<p><strong>${esc(what)}</strong> ${esc(rest)}</p>`;
/** What one register says of the house; the page's script fills it in. */
const facts = (t: Copy, whose: string, which: readonly (keyof Copy['facts'])[]) => `<h3>${esc(whose)}</h3>
<dl>
${which.map((k) => `<div><dt>${esc(t.facts[k])}</dt><dd data-fact="${k}"></dd></div>`).join('\n')}
</dl>`;

const SITE = 'https://kuul.khe.ee';
/** What differs beside the words. KHE's own front page: the globe is there to bring people to it. */
const OF = {
  et: { khe: 'https://khe.ee/', locale: 'et_EE', inChat: 'lumi.jpg', other: 'en' },
  en: { khe: 'https://khe.ee/en/', locale: 'en_GB', inChat: 'lumi-en.jpg', other: 'et' },
} as const satisfies Record<Language, { khe: string; locale: string; inChat: string; other: Language }>;
/** What a search engine reads of the page. */
const dataOf = (t: Copy, language: Language) => ({
  '@context': 'https://schema.org', '@type': 'WebApplication', name: t.title, url: `${SITE}${PATHS[language]}`, description: t.description, inLanguage: language,
  applicationCategory: 'EntertainmentApplication', operatingSystem: 'Web', image: `${SITE}/jaga.jpg`,
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' }, publisher: { '@type': 'Organization', name: 'KHE', url: 'https://khe.ee/' },
});
/** The waiting globe, small, in the page itself: a slow network brings the sharp one seconds later. */
const AT_ONCE = `data:image/webp;base64,${readFileSync(new URL('ootab-kohe.webp', import.meta.url), 'base64')}`;
/** Facebook, Messenger and others keep a picture by its address, so a picture made again has a new one. */
const inChat = (file: string) => `${file}?${createHash('sha256').update(readFileSync(new URL(`../static/${file}`, import.meta.url))).digest('hex').slice(0, 8)}`;
const mark = '<img src="/khe.svg" alt="" width="28" height="28">';

/** A page of KHE's, not of the shop: no shop header, footer or link to it. */
export function render(language: Language): string {
  const { t, names } = PAGES[language];
  const { khe, locale, inChat: picture, other } = OF[language];
  const src = `..${PATHS[language].replace(/\w+\//g, '../')}src`;
  /** Buttons for who and what is in the yard; the snowmen's own counts them. */
  const yard = `<button type="button" data-men aria-label=""><svg viewBox="0 0 32 32" aria-hidden="true">${MAN}</svg><b data-count aria-hidden="true"></b></button>
${OWN.map((k) => `<button type="button" data-own="${k}" aria-label="${esc(names.yard[k])}" aria-pressed="false"><svg viewBox="0 0 32 32" aria-hidden="true">${YARD[k]}</svg></button>`).join('\n')}`;
  const wallDots = colours.map((c, i) => dot('colour', c.hex, 'dot' in c ? c.dot : c.hex, names.colours[i] ?? '')).join('\n');
  const frameDots = FRAMES.map((hex, i) => dot('frame', String(i), hex, names.frames[i] ?? '')).join('\n');
  return `<!doctype html>
<html lang="${language}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#22386b">
<meta name="format-detection" content="telephone=no, date=no, address=no, email=no">
<title>${esc(t.title)} | KHE</title>
<meta name="description" content="${esc(t.description)}">
<link rel="canonical" href="${SITE}${PATHS[language]}">
<link rel="alternate" hreflang="et" href="${SITE}${PATHS.et}">
<link rel="alternate" hreflang="en" href="${SITE}${PATHS.en}">
<link rel="alternate" hreflang="x-default" href="${SITE}${PATHS.et}">
<link rel="icon" href="/khe.svg" type="image/svg+xml">
<meta property="og:type" content="website">
<meta property="og:site_name" content="KHE">
<meta property="og:locale" content="${locale}">
<meta property="og:title" content="${esc(t.chatTitle)}">
<meta property="og:description" content="${esc(t.chatText)}">
<meta property="og:image" content="${SITE}/${inChat(picture)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(dataOf(t, language))}</script>
<link rel="preload" as="image" href="/ootab.webp">
<script src="/algus.js"></script>
<link rel="stylesheet" href="${src}/styles/lumekuul.css">
</head>
<body>
<main data-state="empty">
<header>
<a class="khe" href="${khe}" aria-label="${esc(t.khe)}">${mark}<span>KHE<b>.ee</b></span></a>
<a class="round" href="${PATHS[other]}" hreflang="${other}" lang="${other}" aria-label="${esc(PAGES[other].t.language)}" data-tongue>${other.toUpperCase()}</a>
<button type="button" class="round" data-open="about" aria-label="${esc(t.about)}">${icon('info')}</button>
</header>
<h1>${esc(t.title)}</h1>
<div class="card" data-card hidden><p class="got">${esc(t.got)}</p><p class="said" data-words></p><p class="from" data-from></p></div>
<div class="globe" data-globe><div class="still"><img src="${AT_ONCE}" alt="" width="1100" height="1100" decoding="sync"><img class="sharp" src="/ootab.webp" alt="" width="1100" height="1100"><div class="falling"><i></i><i></i><i></i></div></div></div>
<button type="button" class="rename" data-open="sign">${esc(t.resign)}</button>
<div class="bottom">
<p class="status" role="status" data-status data-failed="${esc(t.failed)}"></p>
<button type="button" class="other" data-other hidden>${esc(t.other)}</button>
<div class="ask" data-ask hidden>
<div class="asked"><p id="varv" data-asked>${esc(t.askWalls)}</p><button type="button" data-fits>${esc(t.fits)}</button></div>
<div class="colours many" role="group" aria-labelledby="varv" data-asks="walls">
${wallDots}
</div>
<div class="colours" role="group" aria-labelledby="varv" data-asks="frames" hidden>
${frameDots}
</div>
<div class="kinds" role="group" aria-labelledby="varv" data-asks="yard" hidden>
${yard}
</div>
</div>
<div class="start" data-for="empty">
<button type="button" class="wide" data-open="search">${icon('pen')}${esc(t.write)}</button>
<div class="two">
<button type="button" class="quiet" data-random>${icon('dice')}${esc(t.random)}</button>
<button type="button" class="quiet" data-open="mine" data-has-mine hidden>${icon('globe')}${esc(t.mine)}</button>
</div>
</div>
<div class="start" data-for="sent" hidden>
<button type="button" class="wide" data-shake>${icon('globe')}${esc(t.shake)}</button>
</div>
<div class="start" data-for="visit" hidden>
<button type="button" class="wide" data-open="search">${icon('pen')}${esc(t.own)}</button>
<div class="two three">
<button type="button" class="quiet" data-shake>${icon('globe')}${esc(t.shake)}</button>
<button type="button" class="quiet" data-adopt>${icon('brush')}${esc(t.edit)}</button>
<button type="button" class="quiet" data-pass hidden>${icon('share')}${esc(t.share)}</button>
<button type="button" class="quiet" data-keep>${icon('picture')}${esc(t.keep)}</button>
</div>
</div>
<div class="start" data-for="shown" hidden>
<button type="button" class="wide" data-share>${icon('share')}<span data-share-name>${esc(t.share)}</span></button>
<div class="two three">
<button type="button" class="quiet" data-shake>${icon('globe')}${esc(t.shake)}</button>
<button type="button" class="quiet" data-edit>${icon('brush')}${esc(t.edit)}</button>
<button type="button" class="quiet" data-open="search">${icon('house')}${esc(t.another)}</button>
</div>
</div>
</div>
<section class="panel" data-for="edit" aria-label="${esc(t.edit)}" hidden>
<div class="tabs" role="group" aria-label="${esc(t.edit)}">
<button type="button" data-tab="walls" aria-pressed="true">${esc(t.walls)}</button>
<button type="button" data-tab="door" aria-pressed="false">${esc(t.door)}</button>
<button type="button" data-tab="windows" aria-pressed="false">${esc(t.windows)}</button>
<button type="button" data-tab="open" aria-pressed="false" hidden>${esc(t.open)}</button>
<button type="button" data-tab="yard" aria-pressed="false" hidden>${esc(t.yard)}</button>
</div>
<div class="part">
<div data-part="walls">
<div class="kinds" role="group" aria-label="${esc(t.walls)}">
${choice('wall', WALLS, names.walls)}
</div>
<div class="colours many" role="group" aria-label="${esc(t.colour)}">
${wallDots}
</div>
</div>
<div data-part="door" hidden>
<div class="kinds" role="group" aria-label="${esc(t.door)}">
${choice('door', DOORS, names.doors)}
</div>
<div class="colours" role="group" aria-label="${esc(t.colour)}">
${PAINTS.map((hex, i) => dot('paint', String(i), hex, names.paints[i] ?? '')).join('\n')}
</div>
<p data-door-hint>${esc(t.doorHint)}</p>
<div class="doors">
<div class="count" role="group" aria-labelledby="kodusid" data-homes hidden>
<span id="kodusid">${esc(t.homes)}</span>
<button type="button" data-home="-1" aria-label="${esc(t.fewerHomes)}">${icon('minus')}</button>
<output data-home-count></output>
<button type="button" data-home="1" aria-label="${esc(t.moreHomes)}">${icon('plus')}</button>
</div>
<button type="button" data-less-door hidden>${icon('cross')}${esc(t.removeDoor)}</button>
</div>
</div>
<div data-part="windows" hidden>
<div class="kinds" role="group" aria-label="${esc(t.windows)}">
${choice('panes', WINDOWS, names.windows)}
</div>
<div class="colours" role="group" aria-label="${esc(t.frames)}">
${frameDots}
</div>
<p data-windows-hint role="status">${esc(t.windowsHint)}</p>
<div class="doors" data-one-window hidden>
<button type="button" data-less-window>${icon('cross')}${esc(t.removeDoor)}</button>
<button type="button" data-every-window>${esc(t.everyWindow)}</button>
</div>
<div class="doors lights" role="group" aria-label="${esc(t.windows)}" data-lights hidden>
<button type="button" data-lit="all" aria-pressed="true">${esc(t.allLit)}</button>
<button type="button" data-lit="home" aria-pressed="false">${esc(t.homeLit)}</button>
</div>
</div>
<div data-part="open" hidden>
<p>${esc(t.openHint)}</p>
</div>
<div data-part="yard" hidden>
<div class="kinds" role="group" aria-label="${esc(t.yard)}">
${yard}
</div>
<p>${esc(t.yardHint)}</p>
</div>
<p class="said" role="status" data-said></p>
</div>
<button type="button" class="done" data-done>${esc(t.done)}</button>
</section>
</main>
<dialog class="search" data-dialog="search" aria-label="${esc(t.write)}">
<form data-form role="search">
<label>${icon('lens')}<input type="text" enterkeyhint="search" autocomplete="off" autocorrect="off" spellcheck="false" role="combobox" aria-expanded="false" aria-controls="aadressid" aria-label="${esc(t.field)}" placeholder="${esc(t.hint)}" data-address></label>
<button type="button" class="cross" data-close aria-label="${esc(t.close)}">${icon('cross')}</button>
</form>
<p class="found" role="status" data-found></p>
<ul id="aadressid" role="listbox" aria-label="${esc(t.suggestions)}" data-list hidden></ul>
<div data-places>
<div data-mine hidden>
<p>${esc(t.mine)}</p>
<ul data-made></ul>
</div>
<p>${esc(t.places)}</p>
<button type="button" data-random>${icon('dice')}${esc(t.anywhere)}</button>
${names.places.map(([name], i) => `<button type="button" data-place="${String(i)}">${icon('house')}${esc(name)}</button>`).join('\n')}
</div>
</dialog>
<dialog class="search sign" data-dialog="sign" aria-labelledby="silt">
<form data-sign-form>
<label for="sildil" id="silt">${esc(t.sign)}</label>
<input type="text" id="sildil" maxlength="${String(LONGEST.sign)}" autocomplete="off" enterkeyhint="done" data-sign>
<button type="submit" class="wide">${esc(t.done)}</button>
</form>
</dialog>
<dialog class="about" data-dialog="share" aria-labelledby="jaga">
<div class="head"><h2 id="jaga" tabindex="-1" autofocus data-share-name>${esc(t.share)}</h2><button type="button" class="cross" data-close aria-label="${esc(t.close)}">${icon('cross')}</button></div>
<div class="with">
<label>${esc(t.from)}<input type="text" maxlength="${String(LONGEST.from)}" autocomplete="off" enterkeyhint="done" placeholder="${esc(t.fromHint)}" data-by></label>
<label>${esc(t.words)}<input type="text" maxlength="${String(LONGEST.words)}" autocomplete="off" enterkeyhint="done" placeholder="${esc(t.wordsHint)}" data-note></label>
</div>
<button type="button" class="wide" data-send>${icon('share')}<span data-send-name>${esc(t.send)}</span></button>
<p class="hint went" role="status" data-went></p>
<div class="give">
<div class="screen" data-screen></div>
<div>
<button type="button" class="wide line" data-save disabled>${icon('picture')}${esc(t.save)}</button>
<p class="hint" role="status" data-given></p>
</div>
</div>
</dialog>
<dialog class="about" data-dialog="keep" aria-labelledby="pilt">
<div class="head"><h2 id="pilt" tabindex="-1" autofocus>${esc(t.keep)}</h2><button type="button" class="cross" data-close aria-label="${esc(t.close)}">${icon('cross')}</button></div>
<div class="give">
<div class="screen" data-kept></div>
<div>
<button type="button" class="wide" data-keep-now>${icon('picture')}${esc(t.keep)}</button>
<p class="hint" role="status" data-keep-said></p>
</div>
</div>
</dialog>
<dialog class="about" data-dialog="about" aria-labelledby="mis-on-paris">
<div class="head"><h2 id="mis-on-paris" tabindex="-1" autofocus>${esc(t.about)}</h2><button type="button" class="cross" data-close aria-label="${esc(t.close)}">${icon('cross')}</button></div>
<div data-any>${told(t.aboutAny)}</div>
<p data-by-hand hidden></p>
<div data-house hidden>
<div data-from-map>
<canvas class="bare" width="1040" height="560" aria-hidden="true" data-bare></canvas>
<p class="hint" data-shape></p>
</div>
${facts(t, t.register, ['year', 'floors', 'walls', 'roof', 'base'])}
<p class="hint" role="status" data-register></p>
<div data-from-map>
${facts(t, t.map, ['size', 'height', 'trees'])}
</div>
</div>
<div data-usual>
${t.aboutParts.map(told).join('\n')}
</div>
<details>
<summary>${esc(t.aboutData)}</summary>
${t.aboutLink.map((p) => `<p>${esc(p)}</p>`).join('\n')}
<a href="${khe}privacy/?lang=${language}#visits">${esc(t.aboutCount)}</a>
</details>
<a class="more" href="${khe}">${mark}${esc(t.more)}</a>
</dialog>
<script type="module" src="${src}/islands/lumekuul.ts"></script>
</body>
</html>
`;
}
