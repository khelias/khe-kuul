import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { render } from '../pages/lumekuul.ts';

const out = new URL('../.pages/', import.meta.url);
mkdirSync(fileURLToPath(out), { recursive: true });
writeFileSync(new URL('index.html', out), render());
