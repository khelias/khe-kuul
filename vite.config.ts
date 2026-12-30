import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const root = fileURLToPath(new URL('.', import.meta.url));
// the page is written by web/pages/lumekuul.ts, before Vite looks for it
execFileSync(process.execPath, [resolve(root, 'web/build/pages.ts')], { stdio: 'inherit' });

export default defineConfig({
  root: resolve(root, 'web/.pages'),
  publicDir: resolve(root, 'web/static'),
  // a small font is a file too: the site's policy takes fonts from its own address only
  build: { outDir: resolve(root, 'dist'), emptyOutDir: true, assetsInlineLimit: 0 },
});
