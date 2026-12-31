// The buildings that were made by hand are kept in our store under the name that a link has for them (docs/decisions/002).
import { inTime } from '../intime.ts';
import type { Blueprint } from './blueprint.ts';

/** `none` when there is none of that name, or one of a later form that this page cannot draw; null when the store does not say. */
export async function fetchHandmade(name: string, signal: AbortSignal, ms: number, fetchFn: typeof fetch = fetch): Promise<Blueprint | 'none' | null> {
  try {
    return await inTime(signal, ms, async (inside) => {
      const answer = await fetchFn(`/api/maja/${name}`, { signal: inside });
      if (answer.status === 404) return 'none';
      if (!answer.ok) return null;
      const house = await answer.json() as Blueprint;
      return house.v === 1 ? house : 'none';
    });
  } catch {
    return null;
  }
}
