// The globes that somebody has made, kept in their own browser and nowhere else: each is its link and its address.

export interface Globe {
  /** which house it is */
  house: string;
  label: string;
  link: string;
  /** whether a hand has put its front door where it is, and else the side that was offered; not known of one from before */
  placed?: boolean;
  offered?: number | undefined;
  /** whether it is a row house, also when somebody has said that it is one home */
  inRow?: boolean;
}

/** The page is alone on its address, so a short name does. */
const KEY = 'kuulid';
/** The oldest gives way. */
export const MOST_GLOBES = 6;

const whole = (g: unknown): g is Globe => {
  const { house, label, link } = (g ?? {}) as Partial<Record<keyof Globe, unknown>>;
  return typeof house === 'string' && typeof label === 'string' && typeof link === 'string' && link.startsWith('#');
};

/** The last one made first; none in a browser that keeps nothing. */
export function globes(): Globe[] {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(kept) ? kept.filter(whole).slice(0, MOST_GLOBES) : [];
  } catch {
    return [];
  }
}

function store(all: readonly Globe[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(all.slice(0, MOST_GLOBES)));
  } catch {
    // a full or a closed store: the link in the address bar still has it
  }
}

export const remember = (globe: Globe): void => { store([globe, ...globes().filter((g) => g.house !== globe.house)]); };
export const forget = (house: string): void => { store(globes().filter((g) => g.house !== house)); };
