// The colours of a house whose colours nobody has said. They are chosen once, for a house chosen here, and go into its
// link, so what is chosen here may change without a sent house changing.
import { colours } from '../../content/copy/lumekuul.ts';
import { seeded } from '@khelias/geo/house/random';
import type { HouseFacts } from '@khelias/geo/house/register';
import { PAINTS } from './styles.ts';

type Name = (typeof colours)[number]['name'];

/** The likelier a colour, the more often it is there. No count of Estonian houses by colour was found: the old ones follow a
 * study of Viljandi's villas and the few hundred houses whose colour OpenStreetMap has, the rest is judged by eye. */
function usual({ finish, thatch, year }: HouseFacts): readonly Name[] {
  // reed roofs sit on bare timber
  if (thatch) return ['Pruun'];
  const y = year ?? 1950;
  if (finish === 'stone') return ['Hall', 'Helehall'];
  // most bricks of the decades after the war are pale silicate ones
  if (finish === 'brick') return y >= 1955 && y < 1992 ? ['Valge', 'Valge', 'Helehall', 'Tumepunane'] : ['Tumepunane', 'Tumepunane', 'Beež'];
  if (finish === 'plaster') return y >= 1992 ? ['Valge', 'Valge', 'Helehall', 'Helehall', 'Beež', 'Hall'] : ['Beež', 'Beež', 'Helehall', 'Valge', 'Tuhmkollane'];
  if (y >= 1992) return ['Valge', 'Helehall', 'Helehall', 'Hall', 'Tumehall', 'Pruun'];
  return y < 1945
    ? ['Tuhmkollane', 'Tuhmkollane', 'Beež', 'Valge', 'Hallikasroheline', 'Pruun', 'Pruun', 'Tumepunane']
    : ['Tuhmkollane', 'Beež', 'Beež', 'Valge', 'Hallikasroheline', 'Helehall', 'Pruun'];
}

const GREEN = PAINTS.indexOf('#2f5a41');
const BROWN = PAINTS.indexOf('#6b4630');
const WHITE = PAINTS.indexOf('#efe9dc');
const BLACK = PAINTS.indexOf('#2b2e36');

/** The walls' colour and the front door's paint, the same every time for the same house. */
export function ownColours(house: string, facts: HouseFacts): { color: string; paint: number } {
  const pick = <T>(what: string, list: readonly T[]) => list[Math.floor(seeded(`${what} ${house}`)() * list.length)] as T;
  const name = pick('colour', usual(facts));
  const color = colours.find((c) => c.name === name);
  if (!color) throw new Error(`no colour ${name}`);
  return { color: color.hex, paint: pick('door', (facts.year ?? 1950) >= 1992 ? [BLACK, BLACK, BROWN, WHITE] : [BROWN, BROWN, GREEN, WHITE, BLACK]) };
}
