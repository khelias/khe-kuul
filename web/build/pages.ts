import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PATHS, type Language } from '../content/copy/index.ts';
import { render } from '../pages/lumekuul.ts';

const out = new URL('../.pages/', import.meta.url);
for (const language of Object.keys(PATHS) as Language[]) {
  const folder = new URL(`.${PATHS[language]}`, out);
  mkdirSync(fileURLToPath(folder), { recursive: true });
  writeFileSync(new URL('index.html', folder), render(language));
}
