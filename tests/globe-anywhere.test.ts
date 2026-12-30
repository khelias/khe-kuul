import { describe, expect, it, vi } from 'vitest';
import { anyHome } from '../web/src/globe/anywhere.ts';

const row = (tunnus: string, ads_oid: string) => ({
  ipikkaadress: `Kase tn 1, ${tunnus}`, aadresstekst: 'Kase tn 1', tunnus, ads_oid, viitepunkt_x: '600000', viitepunkt_y: '6500000',
});
const codeOf = (url: string | URL | Request) => new URL(url instanceof Request ? url.url : url).searchParams.get('address') ?? '';
const answer = (rows: unknown[]) => Promise.resolve(new Response(JSON.stringify({ addresses: rows })));

describe('a home picked at random', () => {
  it('is a home whose number was the one asked for, not a shed or a lookalike', async () => {
    let n = 0;
    const fetchFn = vi.fn<typeof fetch>((url) => {
      n += 1;
      if (n === 1) return answer([row(codeOf(url), 'ME1')]);
      if (n === 2) return answer([row('999', 'EE2')]);
      return answer(n === 11 ? [row(codeOf(url), 'EE3')] : []);
    });
    expect((await anyHome(fetchFn))?.adsOid).toBe('EE3');
    expect(fetchFn).toHaveBeenCalledTimes(16);
  });

  it('gives up at once when the search is down', async () => {
    const fetchFn = vi.fn<typeof fetch>(() => Promise.resolve(new Response('', { status: 503 })));
    expect(await anyHome(fetchFn)).toBeNull();
    expect(fetchFn).toHaveBeenCalledTimes(8);
  });
});
