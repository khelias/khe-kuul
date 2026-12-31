import { BoxGeometry, MeshBasicMaterial } from 'three';
import { buildHouse } from '../web/src/globe/building.ts';
import type { Kit } from '../web/src/globe/kit.ts';
import type { Kept } from '../web/src/globe/link.ts';
import { glassRadius, placeBuildings, turnOf, treesFor } from '../web/src/globe/place.ts';
import { lowParts, openUp, partAt } from '@khelias/geo/house/canopy';
import { NO_FACTS } from '@khelias/geo/house/register';
import type { TileBuilding } from '@khelias/geo/state/types';

const [shape, material] = [new BoxGeometry(), new MeshBasicMaterial()];
const SHAPES = new Set(['box', 'ball', 'square', 'cone', 'bead']);
/** Every material the same one, since only a browser can paint their pictures. */
const kit = new Proxy({}, {
  get: (_, what) => what === 'keep' ? <T>(t: T) => t : ['pane', 'paint', 'shade'].includes(String(what)) ? () => material : what === 'finish' ? () => null : SHAPES.has(String(what)) ? shape : material,
}) as Kit;

const cm = (v: number) => Math.round(v * 100) / 100 || 0;
/** What stands on the chosen house and in its yard, as scene.ts puts it together. */
export function drawn({ changes, facts, color, front, homes, rowLeft, lit }: Pick<Kept, 'changes' | 'facts' | 'color' | 'front' | 'homes' | 'rowLeft' | 'lit'>, main: TileBuilding) {
  const low = lowParts(main);
  const open = (changes.open ?? []).flatMap((o) => partAt(low, o) ?? []);
  const opened = openUp(main, open, low);
  const radius = glassRadius(main);
  const placed = placeBuildings(main, [main], radius, turnOf(opened.building, changes.door, front));
  const [first] = placed;
  if (!first) throw new Error('no house');
  const built = buildHouse(first, facts ?? NO_FACTS, color, kit, true, changes, opened, { ...(homes && { homes }), ...(rowLeft && { rowLeft }), ...(lit && { lit }) });
  const { doors: [door, ...more], windows } = built.fittings;
  const at = (d: typeof door) => (d ? [d.x, d.z, d.nx, d.nz, d.width].map(cm).join(' ') : null);
  return {
    door: at(door),
    ...(more.length > 0 && { more: more.map(at) }),
    windows: windows.map((w) => `${[w.x, w.y, w.z, w.nx, w.nz].map(cm).join(' ')}${w.lit ? ' lit' : ''}`),
    trees: treesFor(placed, radius, built.door).map((t) => [t.x, t.z, t.height].map(cm).join(' ')),
    style: built.style,
  };
}
