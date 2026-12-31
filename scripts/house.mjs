#!/usr/bin/env node
// Keeps a building made by hand in the store (ADR-002), from a file that exports `blueprint` and `name`, what a link has for it.
// Needs the operator's wrangler login. Without a word after the file it adds a new one, or says whether the store has what the file says.
//   --replace puts right the building that has the name, and is never for another one
//   --delete empties it when somebody asks for that: its links then open the ordinary house, and the name stays taken
// Usage: node scripts/house.mjs proov|live <file.ts> [--replace | --delete]
import { execFileSync, spawnSync } from 'node:child_process';
import { randomInt } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { faultsOf } from '../houses/fits.ts';

const die = (why) => { console.error(`house: ${why}`); process.exit(1); };
const [site, given, word, ...more] = process.argv.slice(2);
const db = { proov: 'khe-kuul-proov', live: 'khe-kuul' }[site];
if (!db || !given || more.length > 0 || ![undefined, '--replace', '--delete'].includes(word)) die('usage: node scripts/house.mjs proov|live <file.ts> [--replace | --delete]');
const file = resolve(given);
const { blueprint, name } = await import(pathToFileURL(file).href);
const LETTERS = 'abcdefghijkmnpqrstuvwxyz23456789';
if (!/^[a-z0-9]{1,12}$/.test(name ?? '')) {
  die(`the file has no name of up to 12 small letters and digits. One that nobody can guess: export const name = '${Array.from({ length: 12 }, () => LETTERS[randomInt(LETTERS.length)]).join('')}';`);
}
const faults = word === '--delete' ? [] : faultsOf(blueprint);
if (faults.length > 0) die(faults.join('; '));
// the file is what brings a lost one back under its name, and its history says what was changed
if (site === 'live') {
  const git = (...args) => spawnSync('git', ['-C', dirname(file), ...args], { encoding: 'utf8' }).stdout.trim();
  if (!git('ls-files', file) || git('status', '--porcelain', file)) die('commit the file first: it is the other copy');
}

const root = fileURLToPath(new URL('..', import.meta.url));
const d1 = (sql) => JSON.parse(execFileSync('node_modules/.bin/wrangler', ['d1', 'execute', db, '--remote', '--json', '--env', site === 'proov' ? 'proov' : '', '--command', sql], {
  cwd: root, encoding: 'utf8', env: { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_WRITE_LOGS: 'false' },
}))[0].results;
// `name` is small letters and digits
const kept = () => d1(`SELECT data FROM houses WHERE name = '${name}'`)[0]?.data;
const data = word === '--delete' ? '' : JSON.stringify(blueprint);
const before = kept();
if (before === data) {
  console.log(`${name}: ${data ? 'the store has what the file says' : 'it was deleted before'}`);
} else if (before === undefined && word) {
  die(`there is no ${name}`);
} else if (before !== undefined && !word) {
  die(`${name} is there and ${before ? 'is not what the file says' : 'was deleted'}; --replace puts that same building right`);
} else {
  const day = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Tallinn' });
  d1(`INSERT INTO houses (name, data, day) VALUES ('${name}', '${data.replaceAll("'", "''")}', '${day}') ON CONFLICT (name) DO UPDATE SET data = excluded.data`);
  if (kept() !== data) die('it was NOT kept');
  console.log(`${name}: ${data ? `kept, ${String(data.length)} characters` : 'deleted; Cloudflare keeps its own copy for a restore for some days more'}`);
}
