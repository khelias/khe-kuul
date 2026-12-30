#!/usr/bin/env node
// Deletes what a short link of the snow globe opens, when somebody asks for it (ADR-001): the record's name is made from
// the key in the link, so it cannot be found without the link. Needs the operator's wrangler login.
// The link comes from a stranger's mail, so it is read from the clipboard and never put on a command line, where a shell would run what is in it.
// Usage: pbpaste | node scripts/delete.mjs [--yes]   without --yes it only looks
//        what stands after the link's 1- does too, since a double click can stop at the dash
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { bare } from '../web/src/globe/link.ts';
import { idOf } from '../web/src/globe/short.ts';

const yes = process.argv[2] === '--yes';
if (process.stdin.isTTY || (process.argv.length > 2 && !yes)) {
  console.error('usage: pbpaste | node scripts/delete.mjs [--yes]');
  process.exit(1);
}
const given = readFileSync(0, 'utf8').trim();
const id = await idOf(/^[0-9A-Za-z]{22}$/.test(given) ? `1-${given}` : bare(given.slice(Math.max(0, given.search(/#|%23/)))));
if (!id) {
  console.error('delete: not a whole short link');
  process.exit(1);
}
const root = fileURLToPath(new URL('..', import.meta.url));
// `id` is 22 letters and digits
const d1 = (sql) => JSON.parse(execFileSync('node_modules/.bin/wrangler', ['d1', 'execute', 'khe-kuul', '--remote', '--json', '--command', sql], {
  cwd: root, encoding: 'utf8', env: { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_WRITE_LOGS: 'false' },
}))[0].results;
const look = () => d1(`SELECT day, length(data) AS size FROM locked WHERE id = '${id}'`)[0];
const found = look();
if (!found) {
  console.log('nothing is kept for this link');
} else if (found.size === 0) {
  console.log('it was deleted before');
} else if (!yes) {
  console.log(`kept since ${found.day}; add --yes to delete it`);
} else {
  // the empty row stays: without it whoever has the link could put something behind it again
  d1(`UPDATE locked SET data = X'' WHERE id = '${id}'`);
  console.log(look()?.size === 0 ? 'deleted; Cloudflare keeps its own copy for a restore for some days more' : 'NOT deleted');
}
