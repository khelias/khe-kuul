import type { Step } from './steps.ts';

/** Adds one to today's count of `step`: only its name is sent. A browser that a test drives does not count, and one
 * that will not send it is left in peace. */
export function count(step: Step): void {
  // on its way to the page in the other language, which counts for itself (algus.js)
  if (navigator.webdriver || 'leaves' in document.documentElement.dataset) return;
  try {
    navigator.sendBeacon(`/api/n/${step}`);
  } catch {
    // not counted
  }
}
