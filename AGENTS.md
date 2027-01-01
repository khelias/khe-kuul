# khe-kuul

Workspace-wide rules (push, review, docs, estate ADRs) are in [khe-workspace
`AGENTS.md`](https://github.com/khelias/khe-workspace/blob/main/AGENTS.md).

The snow globe, `kuul.khe.ee`: a public page that puts the building at any Estonian address in a
snow globe. Its point is to bring people to khe.ee, so it links that.

## Links that people have sent

**They open the same house for ever.** Everything here gives way to that.

- The link's `#` part (`web/src/globe/link.ts`) packs places in lists: `paints` in the copy,
  `globe/styles.ts`, and `WINDOWS` in `@khelias/geo`'s `house/shape`. Those lists only grow at the
  end, and the form is never changed.
- `tests/globe-links.json` holds links that earlier versions made, and the snapshot of
  `tests/globe-drawn.test.ts` what they draw. When one fails, the code is put right, never the
  list or the snapshot. A release that adds something to the link adds links made by it.
- Numbered fields after a dash carry the address as chosen, a name and a line of words
  (`globe/words.ts`), the frames' colour, real trees, who is in the yard (`globe/company.ts`), more
  doors and windows of their own kind (10 and 11), the compass bearing of the side in front (12),
  how many homes a row house has (13; one's own is the one with the front door, and an `l` says that with that door in
  the gable the others' are to its left), what is lit (14), and
  what the plate says in place of the address (15), which stays in the link beside it. 7 and 9 are promised
  to the neighbourhood, whose own window is in 14, so 8 stays unused. 16 names a building made by
  hand ([ADR-002](docs/decisions/002-a-building-made-by-hand-is-data-in-our-store.md)). A link
  without a field means what it meant before the field: pale frames, invented trees, one snowman, one
  door, equal windows, a long side in front (`sideOf`), one home, windows lit as the house has them. The
  words are anybody's text: only ever written as text, and shown as the sender's.
- A short link is `#1-` and a key ([ADR-001](docs/decisions/001-a-short-link-opens-a-locked-text.md)):
  made while the "Jaga" sheet is open, and the long one goes when it is not ready, counted as
  `long`. The maker's own address bar and shelf (`globe/shelf.ts`) keep the long one.
- A link opens in the language of the page it was made on: Estonian at `/`, English at `/en/`, and neither address ever moves
  ([ADR-003](docs/decisions/003-a-page-for-each-language-and-a-link-keeps-its-own.md)). The part after the `#` says nothing of it.
- What an app adds after a link is cut off (`fromLink`), and a `#` written as `%23` is led back by
  `web/static/tagasi.js`. The page has no `og:url`, and its canonical address goes as soon as there
  is a house: a browser that shares those instead of the address bar would send an empty globe.

## Deploy

- `scripts/deploy.sh proov`, look at `kuul-proov.khe.ee`, then `scripts/deploy.sh live`, by hand
  from a machine with the operator's wrangler login. It is the only way out: it tests the links
  before and opens them on the site after. `proov` has a database of its own and stays out of search.
- It prints the version that was there. The way back is `npx wrangler rollback <version> --env ""`,
  never past the first version that reads the fields 13 to 15
  (`0486041a-df0b-43bc-8868-28a99e71c8fb`): an older one loses what links with them say. That one
  passes over the `l` of 13. The first that keeps 16 is `105b9a14-4822-41af-b5a6-1ebaad722612`: in an older one a building
  made by hand is the ordinary house, also in what is sent on from there. The first that draws one of form 2 is
  `183d616e-2022-4188-8c88-8566e0989631`.
  The first that draws a window of its own kind as glass from the floor (kinds 5 and 6 in field 11) is
  `58ee3f3f-393d-4a73-9a49-9d0fa18038c8`.
- What a link may newly hold, a colour too, is read by one live version before the next one writes it: else the
  way back leaves sent links that do not open. `scripts/deploy.sh live <worktree>` takes that earlier commit of main.
- Never go back past the first version that has `/en/` (`a754afd1-2c7b-4cf6-afc9-8c0319e8210e`): links made on the English page do not open in
  an older one.
- `SHORT_LINKS` holds our own short links for a `live` run, which opens them too: they are in no file,
  since each opens a globe. `node scripts/links.mjs <site> <other site>` tells whether two sites serve
  the same page.
- `npm run -s counts` shows the sums of each step and where people came from (a post's own link is
  `kuul.khe.ee/?reddit`; `globe/steps.ts`).
- `pbpaste | node scripts/delete.mjs --yes` deletes what a short link opens, when somebody asks for
  it: the link is a stranger's text and never goes on a command line.
- `scripts/d1-restore-check.sh` proves that the database can be restored.
- `node scripts/house.mjs proov|live <file>` keeps a building made by hand in the store, or says whether it has what the
  file says. One made for somebody is never in this repo (ADR-002).

## What is not plain from the code

- The words are in `web/content/copy/`, a file for each language with the same keys, which the types hold together. The lists that a link
  counts on (`paints`, `colours`, `places`) are in `lumekuul.ts` alone. An English button has to fit on one line at 320 px.
- What the building register says comes in Estonian: `inEnglish` has its terms, and one it does not know stays as it is.
- The switch in the header hands the history's state over in `sessionStorage` (`algus.js`): without it one's own globe would open as a
  stranger's letter.
- The Worker binds public building shapes and its own D1, and keeps no log. Static files use no
  quota; a new house takes one to five of the 100,000 requests a day that the account has free.
- A link reads the small packed squares of the map (`v2`, by `linked` in `islands/lumekuul.ts`), an
  address the large tiles (`v1`): its largest home may be too far for the small ones. Both open the
  same house. `node scripts/opening.mjs <hash> <site>...` times a link's opening on slow networks.
- `web/static/_headers` is the content policy: a new data source goes there too.
- Which side is in front is guessed once, for a house chosen here (`@khelias/geo`'s `house/front`),
  and its door and bearing go into the link: a sent house is never guessed again.
- The colour of the walls and of the front door that nobody has said are chosen once too (`globe/own.ts`)
  and go into the link: the rule for new houses may change. What `styleOf` works out is worked out
  again for every link, so it may not.
- The state's shapes close a carport or a porch down to the ground: `@khelias/geo`'s
  `house/canopy` opens the part under a lower roof, else a tap does.
- "Jaga" and "Salvesta pilt" save the globe as a wallpaper drawn in the visitor's own device. The
  browsers inside Android apps and Facebook's save nothing (`globe/apps.ts`), so there the picture
  is shown with what to do.
- A sent house stays under the snow until it is shaken, in Facebook's apps only by a tap, since a
  shaken phone opens their own form for faults (`shakenByApp`). Every load happens in that storm,
  and `web/static/algus.js` decides before the first paint whom the page opens for.
- The yellow button is the next step in every state: an address, the shake, one's own house, "Jaga". What was sent is its
  sender's until something in it is changed, not when "Muuda" is opened, and stays in the browser's history under what
  comes in its place, so that "Back" brings it with its letter. "Back" from the panel or a dialog only closes it
  (`@khelias/ui/back`, the one thing taken from that package), and the entry below then gets the link of the house as it is now. A pen is on the plate only where a tap writes on it.
- From 30 December to 5 January a sent globe has fireworks and a wish, one's own the northern
  lights (`globe/newyear.ts`).
- A page that was left open loads the newer one when it is seen again (`globe/newer.ts`).
- The box "Mis siin on päris?" asks the register about a sent house only when it is opened. When
  khe-geo's tiles are refreshed, their date in the copy (`mapped`) changes with them.
- `scripts/pictures.mjs` makes the page's pictures: run it when the globe looks different or the plate of a sent one
  says something else. Chats keep a picture by its address, so `lumi.jpg` and `lumi-en.jpg` have a part of their own hash after a `?`.
- `bash scripts/check.sh` is the whole check; the commit gate and CI run it.
