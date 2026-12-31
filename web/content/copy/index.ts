// The page's words in each language that it has. Lists that a link counts on are in lumekuul.ts alone: here only their names differ.
import * as et from './lumekuul.ts';
import * as en from './lumekuul.en.ts';

/** The same shape with any words in it. */
type Worded<T> = T extends string ? string : { readonly [K in keyof T]: Worded<T[K]> };
/** One for each thing in a list. */
type Each<T extends readonly unknown[], V> = { readonly [K in keyof T]: V };
export type Copy = Worded<typeof et.lumekuul>;
/** As many names as there are things. */
export type Names = Worded<typeof et.kinds> & {
  readonly colours: Each<typeof et.colours, string>;
  /** on its button, and on the plate */
  readonly places: Each<typeof et.places, readonly [string, string]>;
};

export type Language = 'et' | 'en';
interface Page {
  t: Copy;
  names: Names;
  /** what the building register says, for who reads this page; null when it stays as it is */
  told: (said: string) => string | null;
}
export const PAGES: Record<Language, Page> = {
  et: {
    t: et.lumekuul,
    names: { ...et.kinds, colours: et.colours.map((c) => c.name) as unknown as Names['colours'], places: et.places.map((p) => [p.name, p.label] as const) as unknown as Names['places'] },
    told: (said) => said,
  },
  en: { t: en.lumekuul, names: en.names, told: en.inEnglish },
};
/** Where each is. Links that people have sent are at both, so neither ever moves. */
export const PATHS: Record<Language, string> = { et: '/', en: '/en/' };
