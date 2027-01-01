/** What TypeScript's own list of the browser does not have yet, as far as it is used here. */
declare class CloseWatcher extends EventTarget {
  destroy(): void;
}
