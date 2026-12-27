/**
 * A high resolution clock for elapsed time.
 *
 * performance.now() never jumps when the system clock is corrected, which makes
 * it right for a stopwatch. Adding timeOrigin turns it into an epoch-like value
 * that still makes sense after a page reload.
 *
 * Some systems freeze performance.now() while the computer sleeps. When the wall
 * clock is found to be well ahead, the missing time is added back.
 */
const SLEEP_THRESHOLD_MS = 2_000;

let sleptMs = 0;

export function monotonicNow(): number {
  return performance.timeOrigin + performance.now() + sleptMs;
}

export function reconcileSleep(wallNow = Date.now()): void {
  const gap = wallNow - monotonicNow();
  if (gap > SLEEP_THRESHOLD_MS) sleptMs += gap;
}
