import { isResidential, searchAddresses } from '@khelias/geo/state/inads';
import type { AddressPick } from '@khelias/geo/state/types';

// A building's number starts with its county's three digits and goes on from zero; about one number
// in six is a home with an address, so eight are asked at a time.
const COUNTIES = [101, 102, 103, 104, 105, 107, 108, 109, 110, 111, 112, 113, 114, 115, 116, 118];
const NUMBERS = 50_000;
const AT_ONCE = 8;
const ROUNDS = 5;

/** A home picked at random from all of Estonia; null when the search does not answer or luck runs out. */
export async function anyHome(
  fetchFn: typeof fetch = fetch,
  signal?: AbortSignal,
  random: () => number = Math.random,
): Promise<AddressPick | null> {
  for (let round = 0; round < ROUNDS && !signal?.aborted; round++) {
    const codes = Array.from({ length: AT_ONCE }, () => {
      const county = COUNTIES[Math.floor(random() * COUNTIES.length)] ?? 101;
      return String(county * 1_000_000 + Math.floor(random() * NUMBERS));
    });
    const answers = await Promise.all(codes.map((code) => searchAddresses(code, fetchFn, signal)));
    if (answers.every((a) => a === null)) return null;
    for (const [i, picks] of answers.entries()) {
      const home = picks?.find((p) => p.ehrCode === codes[i] && isResidential(p.adsOid));
      if (home) return home;
    }
  }
  return null;
}
