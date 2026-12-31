import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { lumekuul as t } from '../web/content/copy/lumekuul.ts';
import { render } from '../web/pages/lumekuul.ts';

const read = (file: string) => readFileSync(new URL(file, import.meta.url));

test('the picture that a chat shows has the words of the plate: else run scripts/pictures.mjs <address> lumi', () => {
  expect(JSON.parse(read('lumi-plate.json').toString())).toBe(t.who);
});

test('a picture made again has a new address, since chats keep the one they have seen', () => {
  const hash = createHash('sha256').update(read('../web/static/lumi.jpg')).digest('hex');
  const address = /og:image" content="https:\/\/kuul\.khe\.ee\/lumi\.jpg\?([0-9a-f]{8})"/.exec(render())?.[1];
  expect(address).toBe(hash.slice(0, 8));
});
