import type { Step } from './steps.ts';

/** Adds one to today's count of `step`: only its name is sent. A browser that a test drives does not count, and one
 * that will not send it is left in peace. */
export function count(step: Step): void {
  if (navigator.webdriver) return;
  try {
    navigator.sendBeacon(`/api/n/${step}`);
  } catch {
    // not counted
  }
}
