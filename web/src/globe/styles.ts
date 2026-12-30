// What a house's walls, windows and door are like: as the register and the house's age suggest, else as someone chose.
// A link holds a place in each of these lists, so their order stays and a new one goes to the end.
import type { TileBuilding } from '@khelias/geo/state/types';
import { seeded } from '@khelias/geo/house/random';
import type { Finish, HouseFacts } from '@khelias/geo/house/register';
import { isSmall, WINDOWS, windowKind, type Style } from '@khelias/geo/house/shape';

/** Boards along and up, logs, and what the register calls the rest. */
export const WALLS = ['wood', 'upright', 'log', 'plaster', 'brick', 'stone'] as const;
export type Skin = (typeof WALLS)[number];
export const DOORS = ['panel', 'plank', 'glazed', 'modern', 'double'] as const;
export type DoorKind = (typeof DOORS)[number];
export const CHIMNEYS = ['brick', 'white', 'pipe'] as const;
export type Chimney = (typeof CHIMNEYS)[number];

/** The colours of frames, corners and posts. The first one is what a link means that says nothing of them. */
export const FRAMES = ['#f4efe4', '#383e42', '#8d9296', '#5f412c', '#3c5a45', '#8e3328', '#1f2124'] as const;

/** Front doors' colours. */
export const PAINTS = ['#b23a2e', '#2f5a41', '#33557f', '#6b4630', '#efe9dc', '#2b2e36'] as const;

export type Chosen = { [K in keyof Style]-?: number } & { chimney: Chimney };

/** Every choice made: the person's own, else one that suits the house, the same every time. */
export function styleOf(b: Pick<TileBuilding, 'etak' | 'h' | 'tyyp'>, facts: HouseFacts, own: Style): Chosen {
  const random = seeded(`style ${b.etak}`);
  const [byWall, byDoor, byPaint, byChimney, byFrame] = [random(), random(), random(), random(), random()];
  const year = facts.year ?? 1950;
  const old = year < 1945;
  const small = isSmall(b);
  const finish: Finish = facts.finish ?? (small ? 'wood' : 'plaster');
  const logs = facts.thatch ? 0.7 : year < 1925 ? 0.25 : 0;
  const skin: Skin = finish !== 'wood' ? finish : byWall < logs ? 'log' : byWall > 0.6 ? 'upright' : 'wood';
  const door: DoorKind = !small ? 'double' : old ? (facts.thatch || byDoor < 0.35 ? 'plank' : 'panel') : year < 1992 ? (byDoor < 0.5 ? 'panel' : 'glazed') : 'modern';
  // a new house's door is dark or white more often than red
  const paint = year >= 1992 ? [5, 5, 3, 4, 0] : [0, 0, 1, 2, 3, 1];
  // dark frames came with this century
  const frame = year >= 2004 ? [1, 1, 1, 0, 6] : year >= 1992 ? [0, 0, 3, 1] : [0];
  return {
    wall: own.wall ?? WALLS.indexOf(skin),
    panes: own.panes ?? WINDOWS.indexOf(windowKind(facts.year)),
    door: own.door ?? DOORS.indexOf(door),
    paint: own.paint ?? paint[Math.floor(byPaint * paint.length)] ?? 0,
    frame: own.frame ?? frame[Math.floor(byFrame * frame.length)] ?? 0,
    chimney: year >= 1992 ? 'pipe' : byChimney < 0.35 ? 'white' : 'brick',
  };
}
