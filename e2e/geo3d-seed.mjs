// Seeds the local R2 bucket `wrangler dev` reads (.wrangler/state) with a single synthetic
// LoD2 tile (v1/1000_13000.json.gz, invented house at 500250, 6500250) for e2e/preview.spec.ts.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { getPlatformProxy } from 'wrangler';

const out = mkdtempSync(join(tmpdir(), 'geo3d-seed-'));
const { env, dispose } = await getPlatformProxy({ persist: true, remoteBindings: false });
try {
  const file = join(out, '1000_13000.json.gz');
  execFileSync('python3', ['-I', 'node_modules/@khelias/geo/scripts/geo3d_tiles.py', '--fixture', file], { stdio: ['ignore', 'ignore', 'inherit'] });
  await env.GEO3D.put('v1/1000_13000.json.gz', readFileSync(file), {
    httpMetadata: { contentType: 'application/json; charset=utf-8', contentEncoding: 'gzip' },
  });
} finally {
  await dispose();
  rmSync(out, { recursive: true, force: true });
}
console.log('geo3d-seed: v1/1000_13000.json.gz');
