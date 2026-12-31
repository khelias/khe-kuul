import type { Blueprint } from '../web/src/globe/handmade/blueprint.ts';
import { shapeOf } from '../web/src/globe/handmade/blueprint.ts';
import { REPEAT } from '../web/src/globe/building.ts';
import { glassRadius } from '../web/src/globe/place.ts';

/** How far each corner of these triangles is from the glass's middle. */
const corners = (at: readonly number[]) => Array.from({ length: at.length / 3 }, (_, i) => Math.hypot(...at.slice(3 * i, 3 * i + 3)));

/** What would make a building look wrong in its glass; empty when it can be put in the store. */
export function faultsOf(house: Blueprint): string[] {
  const { v, middle: [mx, mz], radius, turn, blocks, bits, panes, kinds = [], trees = [], mouth } = house;
  const faults: string[] = [];
  if (![1, 2].includes(v)) faults.push('a form that the page does not know');
  // a file from another repo has not been through the type check
  const what: unknown = house.what;
  if (what !== undefined && what !== 'chip') faults.push('something that the page has no words for');
  const number: unknown = house.ehr;
  if (number !== undefined && !(typeof number === 'string' && /^\d{9}$/.test(number))) faults.push('a number that the register does not have');
  const later = [house.kinds, house.trees, ...blocks.flatMap((b) => [b.finish, b.ridge, b.low, b.covered]), ...panes.map((q) => q.kind), ...bits.map((b) => b.shines)];
  if (v === 1 && later.some((part) => part !== undefined)) faults.push('parts of form 2 in one that says it is of form 1');
  if (blocks.some((b) => b.finish !== undefined && !Object.hasOwn(REPEAT, b.finish))) faults.push('a finish that is not there');
  if (blocks.length === 0) return [...faults, 'no blocks'];
  const main = shapeOf(house, 0, 0);
  const spots = [...bits.map((b) => b.at), ...panes.map((q) => [q.x, q.y, q.z] as const), mouth].map(([x, y, z]) => [x - mx, y, z - mz] as const);
  // as far as a part reaches from its middle, whichever way it is tipped
  const far = [...spots.map((s, i) => Math.hypot(...s) + (i < bits.length ? Math.hypot(...(bits[i]?.size ?? [])) / 2 : 0)), ...corners([...main.walls, ...main.roofs])];
  if (![radius, turn, ...main.walls, ...main.roofs, ...spots.flat(), ...bits.flatMap((b) => b.size), ...kinds.flatMap((k) => [k.width, k.height, ...k.posts, ...k.rails]), ...trees.flat()].every(Number.isFinite)) faults.push('something that is not a number');
  if (panes.some((q) => q.kind !== undefined && !kinds[q.kind])) faults.push('a window of a kind that is not there');
  // what is put into the yard keeps off the box round the blocks and knows nothing of these; the branches reach 0.27 of the height
  const [wide, , deep] = main.size;
  if (trees.some(([x, z, high]) => Math.abs(x - mx) + 0.27 * high > wide / 2 || Math.abs(z - mz) + 0.27 * high > deep / 2)) faults.push('a fir that is not between the parts of the building');
  if (far.some((r) => r > 0.92 * radius)) faults.push('a part that is too near the glass');
  if (radius > glassRadius(main)) faults.push('a larger glass than an ordinary house of this size has');
  return faults;
}
