# khe-kuul

[![CI](https://github.com/khelias/khe-kuul/actions/workflows/ci.yml/badge.svg)](https://github.com/khelias/khe-kuul/actions/workflows/ci.yml)

**Lumekuul** puts the building at any Estonian address in a snow globe, to put right, shake and send to somebody: [kuul.khe.ee](https://kuul.khe.ee). In Estonian and [in English](https://kuul.khe.ee/en/), free, without an account.

[![A house in the snow globe](docs/lumekuul.jpg)](https://kuul.khe.ee)

## How it works

- The visitor's own browser asks the state's open data for the address, the building's shape and what the register knows, through [`@khelias/geo`](https://github.com/khelias/khe-geo), and draws the globe with three.js.
- A globe is its link: the house and all that was changed stand after the `#`, which no server gets.
- A short link is the same text locked in the sender's browser. The server keeps it and cannot read it ([decision 001](docs/decisions/001-a-short-link-opens-a-locked-text.md)).
- A small Cloudflare Worker serves the building shapes and the locked texts and counts how many times each step is taken, without a trace of who took it.

## Run it

```
npm ci
npx playwright install chromium
bash scripts/check.sh
npx wrangler dev
```

The local site has one made-up house, after `node e2e/geo3d-seed.mjs`.

## Licence

MIT for the code. The building shapes, addresses and tree heights are open data of Maa- ja Ruumiamet, and the facts are the building register's. The KHE mark is not part of the licence.
