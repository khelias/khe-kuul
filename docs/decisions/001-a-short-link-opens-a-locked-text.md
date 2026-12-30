# ADR-001: A short link opens a text that the server keeps locked

- **Status:** Accepted (2026-12-30), moved here the same day from khe-makett, where it was ADR-004
- **Related:** estate [ADR-004](https://github.com/khelias/khe-architecture/blob/main/decisions/004-app-backend-and-identity.md) points 6 and 7

## Context

The snow globe's link carries the whole globe after its `#`: the house, what
was put right, the address, a name and a line of words. No server gets that
part, and the page said so. But a house that was put right is about 325
characters that look like noise in a chat, and every new thing one can change
makes it longer. Our server had kept nothing that a visitor wrote.

## Decision

1. **The browser locks the link's text, and our Worker keeps it locked.** The
   short link is `#1-` and a random 128-bit key in 22 letters and digits. From
   the key HKDF makes the record's name and the AES-GCM key
   (`web/src/globe/short.ts`). Our server gets the name and the locked text,
   and can make neither the key nor the text from them.
2. **What is locked is the long link itself.** Everything that opens and checks
   a long link stays as it is, long links open for ever, and the long one is
   sent when the short one is not ready. The tap on "Jaga" never waits for the
   server: an iPhone copies only in the moment of the tap.
3. **A record is kept for good, written once and never changed.** A link found
   in a chat two years later opens (operator, 2026-12-30). It has the day it was
   made, should a time limit come. The one who has a link can ask for its record
   to be deleted (`scripts/delete.mjs`); without the link nobody can find
   it. The emptied row stays, so that nobody puts something behind the link
   again, and no browser keeps a copy (`no-store`). D1's own copies for a
   restore hold the text for some days more.
4. **The store knows nothing of globes** (`worker/src/locked.ts`). Another page
   with a long link can use it. The second one moves it to an address of its
   own; until then it is a route of the globe's Worker.
5. **Writing has limits,** since anybody can write: 4 KB, a number a minute from
   one address, and a number a day in all. The daily one is there for the maker's other
   sites, which share the account's free D1 writes, and so each counted step
   has both limits too.

## Alternatives considered

- **A link shortener,** ours or another's: it would read the name, the words and
  the address of everybody who sends a globe.
- **PrivateBin in a container at home:** it locks in the browser too, but every
  sent globe would stop opening whenever the home server or its line is down.
- **An id from the server beside the key,** as Excalidraw does: a longer link,
  and one more thing that can be cut off.

## Consequences

- A short link needs our store. If the database is lost, those globes are lost,
  so `scripts/d1-restore-check.sh` passes before the first one is sent.
- "We cannot read it" holds as long as the page we serve is honest and the key
  stays after the `#`. An app that writes the `#` as `%23` asks our server for a
  path with the key in it; the page leads it back, and the Worker keeps no log.
- What is typed while the sheet is open may be stored more than once. The keys
  of the drafts are thrown away with the page, so nobody can open them.
- We cannot tell a locked text from any other 4 KB, so somebody can keep their
  own there; it is served as plain bytes that no browser runs. At the day's limit
  the free 500 MB would last about two months of steady abuse: the sum `locked`
  in `npm run -s counts` shows it, and past it the long link is sent.
- A Worker older than the first one that reads `#1-` shows every short link as
  broken: a rollback does not go further back than that.
