// A page that was left open and comes back after a while: whether the site has a newer one by then.

/** After this long out of sight it is asked. */
export const AWAY_MS = 10 * 60_000;
/** An answer later than this finds somebody who has begun to do something. */
export const SOON_MS = 3000;

/** The page's own scripts and styles: a file that changes gets another name. */
const assets = (html: string) => [...html.matchAll(/\b(?:src|href)="([^"]*\/assets\/[^"]+)"/g)].map(([, name = '']) => name);

/** Whether the page on the server now has a file that `own`, the one that runs, has not; null when it cannot be told. */
async function hasNewer(own: ReadonlySet<string>, fetchFn: typeof fetch): Promise<boolean | null> {
  try {
    // the page that stands here, in its own language
    const answer = await fetchFn('./', { cache: 'no-cache' });
    const now = answer.ok ? assets(await answer.text()) : [];
    return now.length > 0 ? now.some((name) => !own.has(name)) : null;
  } catch {
    return null;
  }
}

/** Calls `load` when the page is seen again, a newer one is there and `free` says that nothing is lost by it; else it is asked
 * again the next time that the page is seen or `line`, the window, is back on the network. */
export function watchForNewer(page: Document, line: EventTarget, fetchFn: typeof fetch, free: () => boolean, load: () => void, now = () => Date.now()): void {
  const own = new Set(assets(page.head.innerHTML));
  if (own.size === 0) return;
  let since: number | null = null;
  let due = false;
  let asking = false;
  const ask = async () => {
    if (!due || asking || page.hidden || !free()) return;
    asking = true;
    const began = now();
    const newer = await hasNewer(own, fetchFn);
    asking = false;
    if (newer === false) due = false;
    if (newer && !page.hidden && free() && now() - began < SOON_MS) load();
  };
  page.addEventListener('visibilitychange', () => {
    if (page.hidden) {
      since ??= now();
      return;
    }
    if (since !== null && now() - since >= AWAY_MS) due = true;
    since = null;
    void ask();
  });
  line.addEventListener('online', () => { void ask(); });
}
