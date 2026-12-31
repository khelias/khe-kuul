// What the snow globe's page counts: its Worker takes these names and no others.

/** The page opened without a house, a house from a link, a link whose house did not come, by why (`lost`: its data did not, `flat`: the browser
 * draws no 3D, `bare`: the map has no shape there), and one that is cut or not kept, a globe made (typed, one of the examples, a random one), the
 * first one made after a house from a link, the link sent, the long one sent for want of a short one, a house from a link put right and sent back,
 * the picture saved, the way on to khe.ee, and of a sent globe whose front was guessed whether that side was left in front or changed. */
const DONE = ['opened', 'visited', 'lost', 'flat', 'bare', 'broken', 'typed', 'example', 'random', 'after', 'sent', 'long', 'back', 'saved', 'khe', 'front', 'turned'] as const;
/** The posts of our own that people come from, each by a link of its own: kuul.khe.ee/?reddit, also before a house's `#`. */
const POSTS = ['facebook', 'grupp', 'reddit', 'leht'] as const;
/** From these sites without such a mark: by what others share there, or by our post if the site dropped the mark. */
const SITES = { facebook: 'viafacebook', reddit: 'viareddit' } as const;
export const STEPS = [...DONE, ...POSTS, SITES.facebook, SITES.reddit] as const;

export type Step = (typeof STEPS)[number];

/** Where a page was opened from: by the mark on its link, or else by the site before it. */
export function placeOf(search: string, referrer: string): Step | undefined {
  const query = new URLSearchParams(search);
  const site = (/^[a-z-]+:\/\/([^/:]+)/.exec(referrer)?.[1] ?? '').split('.');
  return POSTS.find((name) => query.has(name)) ?? (['facebook', 'reddit'] as const).filter((name) => site.includes(name)).map((name) => SITES[name])[0];
}
