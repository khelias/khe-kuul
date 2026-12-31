// The snow globe's own Worker, kuul.khe.ee: the house shapes from R2, the sums of what is done there, what short links open, locked, and the houses made by hand. Everything else is
// a static file, which Cloudflare answers without waking this, so only a new house, a counted step, a short link and a house made by hand go against the free daily quota.
import { STEPS } from '../../web/src/globe/steps.ts';
import { house } from './houses.ts';
import { json } from './json.ts';
import { add, allowed, fromHere, locked, MOST_LOCKED, MOST_STEPS, type Limit, type LockedDb } from './locked.ts';
import { tile, type Geo3dBucket } from '@khelias/geo/tiles';

export interface KuulEnv {
  /** public Maa- ja Ruumiamet LoD2 building tiles of 500 m, and packed ones of 250 m (wrangler.jsonc r2_buckets) */
  GEO3D?: Geo3dBucket;
  /** the sums, the locked texts and the houses of migrations (wrangler.jsonc d1_databases) */
  COUNTS?: LockedDb;
  /** wrangler.jsonc ratelimits, each by the minute and the address it comes from */
  COUNT_LIMIT?: Limit;
  LOCK_LIMIT?: Limit;
  /** the most of a step and of locked texts in a day, where it is less than the live site's (the trial site's vars) */
  MOST_A_DAY?: string;
}

const atMost = (n: number, { MOST_A_DAY }: KuulEnv) => Math.min(n, Number(MOST_A_DAY ?? n));

/** One more of a step, without a trace of who took it. A program can add too, so a sudden jump in the sums is not people. */
async function count(request: Request, step: string, env: KuulEnv, now: Date): Promise<Response> {
  const { COUNTS: db, COUNT_LIMIT } = env;
  if (!STEPS.some((s) => s === step)) return json({ error: 'not found' }, 404);
  if (request.method !== 'POST') return json({ error: 'method not allowed' }, 405);
  if (!fromHere(request)) return json({ error: 'not from here' }, 403);
  if (!(await allowed(COUNT_LIMIT, request))) return json({ error: 'too many' }, 429);
  try {
    if (!db) throw new Error('no COUNTS');
    if (!(await add(db, step, atMost(MOST_STEPS, env), now))) return json({ error: 'too many' }, 429);
  } catch {
    return json({ error: 'not counted' }, 503);
  }
  return new Response(null, { status: 204 });
}

/** An answer of data only; the pages' own headers are in web/static/_headers. */
const HEADERS = {
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Strict-Transport-Security': 'max-age=31536000',
  'X-Content-Type-Options': 'nosniff',
} as const;

export async function handle(request: Request, env: KuulEnv, now = new Date()): Promise<Response> {
  const url = new URL(request.url);
  const step = /^\/api\/n\/([a-z]+)$/.exec(url.pathname)?.[1];
  const id = /^\/api\/l\/([0-9A-Za-z]{22})$/.exec(url.pathname)?.[1];
  const name = /^\/api\/maja\/([a-z0-9]{1,12})$/.exec(url.pathname)?.[1];
  const answer = step !== undefined ? await count(request, step, env, now)
    : id !== undefined ? await locked(request, id, env.COUNTS, env.LOCK_LIMIT, now, atMost(MOST_LOCKED, env))
      : name !== undefined ? await house(request, name, env.COUNTS)
        : url.pathname.startsWith('/api/eelvaade/') ? await tile(request, url, env.GEO3D)
          : json({ error: 'not found' }, 404);
  for (const [name, value] of Object.entries(HEADERS)) answer.headers.set(name, value);
  return answer;
}

export default { fetch: (request: Request, env: KuulEnv) => handle(request, env) };
