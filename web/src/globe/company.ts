// Who and what the people of the house have in their yard, as they say it themselves: snowmen, a dog, a cat,
// a car, a sledge. How they look is in figures.ts.

export const OWN = ['dog', 'cat', 'car', 'sledge'] as const;
export type Own = (typeof OWN)[number];
export type Yard = { men: number } & Record<Own, boolean>;

export const MOST_MEN = 4;
/** A yard that nobody has said anything of. */
export const USUAL_YARD: Yard = { men: 1, dog: false, cat: false, car: false, sledge: false };

/** How a link writes it: how many snowmen, then a letter for each of the others. */
const LETTERS: Record<Own, string> = { dog: 'd', cat: 'c', car: 'a', sledge: 's' };
export const spellYard = (yard: Yard): string => String(yard.men) + OWN.filter((k) => yard[k]).map((k) => LETTERS[k]).join('');
export function readYard(text: string): Yard | null {
  if (!/^[0-4][a-z]*$/.test(text)) return null;
  const has = (k: Own) => text.includes(LETTERS[k]);
  return { men: Number(text[0]), dog: has('dog'), cat: has('cat'), car: has('car'), sledge: has('sledge') };
}
