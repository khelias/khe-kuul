/** Asks with a signal that ends with the given one or after `ms`: by hand, since AbortSignal.any is not in every phone yet. */
export async function inTime<T>(signal: AbortSignal, ms: number, ask: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const ctrl = new AbortController();
  const stop = () => { ctrl.abort(); };
  const timer = setTimeout(stop, ms);
  signal.addEventListener('abort', stop, { once: true });
  try {
    return await ask(ctrl.signal);
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', stop);
  }
}
