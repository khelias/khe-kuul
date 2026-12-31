// Seeds the local R2 bucket `wrangler dev` reads (.wrangler/state) with the synthetic LoD2 tiles of an invented house at
// 500250, 6500250: v1/1000_13000, and in v2/ the four squares that meet there, itself in 2001_26001.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { getPlatformProxy } from 'wrangler';

const out = mkdtempSync(join(tmpdir(), 'geo3d-seed-'));
const { env, dispose } = await getPlatformProxy({ persist: true, remoteBindings: false });
try {
  execFileSync('python3', ['-I', 'node_modules/@khelias/geo/scripts/geo3d_tiles.py', '--fixture-set', out], { stdio: ['ignore', 'ignore', 'inherit'] });
  for (const form of ['v1', 'v2']) {
    for (const name of readdirSync(join(out, form)).filter((f) => f.endsWith('.gz'))) {
      await env.GEO3D.put(`${form}/${name}`, readFileSync(join(out, form, name)), {
        httpMetadata: { contentType: 'application/json; charset=utf-8', contentEncoding: 'gzip' },
      });
      console.log(`geo3d-seed: ${form}/${name}`);
    }
  }
} finally {
  await dispose();
  rmSync(out, { recursive: true, force: true });
}
