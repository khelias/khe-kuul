// Puts a building made by hand into the globe, with the globe's own snow, night and lit windows.
import * as THREE from 'three';
import { wallGeometry, type Triple } from '@khelias/geo/house/parts';
import { seeded } from '@khelias/geo/house/random';
import { NO_FACTS } from '@khelias/geo/house/register';
import { NO_CHANGES, USUAL } from '@khelias/geo/house/shape';
import { layRoof, layWindows, REPEAT, startHouse, type House } from '../building.ts';
import type { Kit } from '../kit.ts';
import { paneFor } from '../panes.ts';
import type { PlacedBuilding } from '../place.ts';
import { styleOf } from '../styles.ts';
import { plantTrees } from '../yard.ts';
import { wallsOf, type Block, type Blueprint, type Glazing, type Opening } from './blueprint.ts';

export function dress(p: PlacedBuilding, blueprint: Blueprint, kit: Kit): House {
  const { keep } = kit;
  const { middle: [mx, mz], blocks, pane, kinds = [], panes, bits, trees = [], mouth, seed } = blueprint;
  const start = startHouse(p, kit);
  const { group, toScene, solid, put, lamplight, light } = start;
  const here = ([x, y, z]: Triple): Triple => [x - mx, y, z - mz];

  const look = (b: Block) => `${b.color} ${b.finish ?? 'upright'}`;
  for (const same of new Set(blocks.map(look))) {
    const some = blocks.filter((b) => look(b) === same);
    const finish = some[0]?.finish ?? 'upright';
    const mat = keep(new THREE.MeshStandardMaterial({ color: some[0]?.color, map: kit.finish(finish), envMapIntensity: 0.9, roughness: 0.75, side: THREE.DoubleSide }));
    solid(wallGeometry(some.flatMap((b) => wallsOf(blueprint, b)), REPEAT[finish]), mat);
  }
  layRoof(solid, p.building.roofs, 0.35, kit);

  const pipe = keep(new THREE.CylinderGeometry(0.5, 0.5, 1, 20));
  const own: Readonly<Record<string, THREE.Material>> = { snow: kit.snow, glass: kit.dark };
  const parts = bits.map((b) => ({ ...b, at: here(b.at) }));
  const [shining, still] = [parts.filter((b) => b.of === 'lit' || b.shines), parts.filter((b) => b.of !== 'lit' && !b.shines)];
  for (const of of new Set(still.map((b) => b.of))) {
    for (const round of [false, true]) put(round ? pipe : kit.box, own[of] ?? kit.paint(of), still.filter((b) => b.of === of && !!b.round === round), true);
  }

  // every light comes on by itself
  const when = seeded(`light ${seed}`);
  const windows = panes.map((q) => ({ ...q, x: q.x - mx, z: q.z - mz, lit: !!q.lit, ground: false }));
  const lamps = windows.filter((w) => w.lit).map((w) => ({ w, pane: paneFor(when()), at: when() }));
  const usual: Glazing = { ...pane, posts: [], rails: [], frame: '#1f2124' };
  [usual, ...kinds].forEach((kind, i) => {
    const mine = (w: Opening) => (w.kind === undefined ? 0 : w.kind + 1) === i;
    layWindows(start, kit, kit.paint(kind.frame), windows.filter(mine), lamps.filter(({ w }) => mine(w)), kind);
  });
  if (trees.length > 0) plantTrees(group, trees.map(([x, z, height]) => ({ x: x - mx, z: z - mz, height })), keep);
  for (const of of new Set(shining.map((b) => b.of))) {
    // a lamp comes on by itself, a sign all at once
    const together = of === 'lit' ? null : when();
    const mat = of === 'lit' ? kit.lit : keep(new THREE.MeshBasicMaterial({ color: of, toneMapped: false }));
    for (const round of of === 'lit' ? [false] : [false, true]) {
      const same = shining.filter((b) => b.of === of && (of === 'lit' || !!b.round === round));
      lamplight(round ? pipe : kit.box, mat, same.map(() => ({ at: together ?? when() })), same);
    }
  }

  const [x, y, z] = here(mouth);
  const [smokeX, smokeZ] = toScene(x, z);
  return {
    group,
    // nothing on it can be put right
    shell: null,
    fittings: { walls: [], doors: [], windows: [], storey: 3, kind: USUAL, row: null },
    style: styleOf(p.building, NO_FACTS, NO_CHANGES.style),
    smoke: [smokeX, y, smokeZ],
    door: null,
    paint: () => undefined,
    mark: () => undefined,
    light,
  };
}
