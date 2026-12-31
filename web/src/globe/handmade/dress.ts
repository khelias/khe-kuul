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
import { wallsOf, type Blueprint } from './blueprint.ts';

export function dress(p: PlacedBuilding, blueprint: Blueprint, kit: Kit): House {
  const { keep } = kit;
  const { middle: [mx, mz], blocks, pane, panes, bits, mouth, seed } = blueprint;
  const start = startHouse(p, kit);
  const { group, toScene, solid, put, lamplight, light } = start;
  const here = ([x, y, z]: Triple): Triple => [x - mx, y, z - mz];

  for (const color of new Set(blocks.map((b) => b.color))) {
    const mat = keep(new THREE.MeshStandardMaterial({ color, map: kit.finish('upright'), envMapIntensity: 0.9, roughness: 0.75, side: THREE.DoubleSide }));
    solid(wallGeometry(blocks.filter((b) => b.color === color).flatMap((b) => wallsOf(blueprint, b)), REPEAT.upright), mat);
  }
  layRoof(solid, p.building.roofs, 0.35, kit);

  const pipe = keep(new THREE.CylinderGeometry(0.5, 0.5, 1, 20));
  const own: Readonly<Record<string, THREE.Material>> = { snow: kit.snow, glass: kit.dark };
  const parts = bits.map((b) => ({ ...b, at: here(b.at) }));
  for (const of of new Set(parts.map((b) => b.of))) {
    if (of === 'lit') continue;
    for (const round of [false, true]) put(round ? pipe : kit.box, own[of] ?? kit.paint(of), parts.filter((b) => b.of === of && !!b.round === round), true);
  }

  // every light comes on by itself
  const when = seeded(`light ${seed}`);
  const windows = panes.map((q) => ({ ...q, x: q.x - mx, z: q.z - mz, lit: !!q.lit, ground: false }));
  const lamps = windows.filter((w) => w.lit).map((w) => ({ w, pane: paneFor(when()), at: when() }));
  layWindows(start, kit, kit.paint('#1f2124'), windows, lamps, { ...pane, posts: [], rails: [] });
  const shining = parts.filter((b) => b.of === 'lit');
  lamplight(kit.box, kit.lit, shining.map(() => ({ at: when() })), shining);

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
