import { BoxGeometry, Color, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Quaternion, Vector3, type Material, type MeshStandardMaterial } from 'three';
import { buildHouse } from '../web/src/globe/building.ts';
import { shapeOf, type Blueprint } from '../web/src/globe/handmade/blueprint.ts';
import { dress } from '../web/src/globe/handmade/dress.ts';
import type { Kit } from '../web/src/globe/kit.ts';
import type { Kept } from '../web/src/globe/link.ts';
import { glassRadius, placeBuildings, turnOf, treesFor } from '../web/src/globe/place.ts';
import { lowParts, openUp, partAt } from '@khelias/geo/house/canopy';
import { NO_FACTS } from '@khelias/geo/house/register';
import { WINDOWS } from '@khelias/geo/house/shape';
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
    windows: windows.map((w) => `${[w.x, w.y, w.z, w.nx, w.nz].map(cm).join(' ')}${w.lit ? ' lit' : ''}${w.own ? ` of kind ${String(WINDOWS.indexOf(w.own))}` : ''}`),
    trees: treesFor(placed, radius, built.door).map((t) => [t.x, t.z, t.height].map(cm).join(' ')),
    style: built.style,
  };
}

/** Every part of a building made by hand: what it is of, where, how large, how it is turned and how bright, when half of the lights are on. */
export function drawnByHand(blueprint: Blueprint): string[] {
  const named = (name: string) => Object.assign(new MeshBasicMaterial(), { name });
  const seen = new Map<string, Material>();
  const of = (name: string) => { const m = seen.get(name) ?? named(name); seen.set(name, m); return m; };
  const told = new Proxy({}, {
    get: (_, key) => { const what = String(key); return what === 'keep' ? <T>(t: T) => t : what === 'pane' || what === 'paint' ? (kind: string) => of(kind) : what === 'finish' ? () => null : SHAPES.has(what) ? shape : of(what); },
  }) as Kit;
  const main = shapeOf(blueprint, 500250, 6500250);
  const [first] = placeBuildings(main, [main], blueprint.radius, blueprint.turn);
  if (!first) throw new Error('no house');
  const built = dress(first, blueprint, told);
  built.light(0.5);
  const parts = [`smoke ${(built.smoke ?? []).map(cm).join(' ')}`];
  built.group.updateMatrixWorld();
  built.group.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const m = o.material as MeshStandardMaterial;
    const what = m.name || `#${m.color.getHexString()}`;
    if (!(o instanceof InstancedMesh)) {
      const g = (o as Mesh).geometry;
      g.computeBoundingBox();
      parts.push(`${what} ${[...(g.boundingBox?.min.toArray() ?? []), ...(g.boundingBox?.max.toArray() ?? [])].map(cm).join(' ')}`);
      return;
    }
    const [matrix, at, turn, size, shine] = [new Matrix4(), new Vector3(), new Quaternion(), new Vector3(), new Color()];
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, matrix);
      matrix.premultiply(o.matrixWorld).decompose(at, turn, size);
      if (o.instanceColor) o.getColorAt(i, shine);
      parts.push(`${what} ${[...at.toArray(), ...size.toArray(), ...turn.toArray()].map(cm).join(' ')}${o.instanceColor ? ` ${String(cm(shine.r))}` : ''}`);
    }
  });
  return parts;
}
