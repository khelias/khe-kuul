import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { PAGES, type Language } from '../web/content/copy/index.ts';
import { render } from '../web/pages/lumekuul.ts';

const read = (file: string) => readFileSync(new URL(file, import.meta.url));

const SHOWN: readonly [Language, string][] = [['et', 'lumi.jpg'], ['en', 'lumi-en.jpg']];

test.each(SHOWN)('the picture that a chat shows (%s) has the words of the plate: else run scripts/pictures.mjs <address> with its name', (language, picture) => {
  expect((JSON.parse(read('lumi-plate.json').toString()) as Record<string, string>)[picture]).toBe(PAGES[language].t.who);
});

test.each(SHOWN)('a picture made again (%s) has a new address, since chats keep the one they have seen', (language, picture) => {
  const hash = createHash('sha256').update(read(`../web/static/${picture}`)).digest('hex');
  expect(render(language)).toContain(`og:image" content="https://kuul.khe.ee/${picture}?${hash.slice(0, 8)}"`);
});
