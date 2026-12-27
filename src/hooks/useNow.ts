import { useEffect, useEffectEvent, useSyncExternalStore } from "react";

/**
 * One shared clock per granularity. Ticks are aimed at the next boundary rather
 * than repeated every second, so they cannot drift.
 */
function createTicker(step: number) {
  const listeners = new Set<() => void>();
  let current = 0;
  let timer = 0;

  const read = () => Math.floor(Date.now() / step) * step;

  const update = () => {
    const next = read();
    if (next === current) return;
    current = next;
    for (const listener of listeners) listener();
  };

  const schedule = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(
      () => {
        update();
        schedule();
      },
      step - (Date.now() % step),
    );
  };

  const onVisible = () => {
    if (document.visibilityState !== "visible") return;
    update();
    schedule();
  };

  const onReturn = () => {
    update();
    schedule();
  };

  return {
    subscribe(listener: () => void) {
      if (listeners.size === 0) {
        current = read();
        schedule();
        document.addEventListener("visibilitychange", onVisible);
        window.addEventListener("focus", onReturn);
        window.addEventListener("pageshow", onReturn);
      }
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) {
          window.clearTimeout(timer);
          document.removeEventListener("visibilitychange", onVisible);
          window.removeEventListener("focus", onReturn);
          window.removeEventListener("pageshow", onReturn);
        }
      };
    },
    getSnapshot: () => (listeners.size > 0 ? current : read()),
  };
}

const secondTicker = createTicker(1_000);
const minuteTicker = createTicker(60_000);

/** Current time, floored to the second or minute. Re-renders once per step. */
export function useNow(granularity: "second" | "minute" = "second"): number {
  const ticker = granularity === "minute" ? minuteTicker : secondTicker;
  return useSyncExternalStore(ticker.subscribe, ticker.getSnapshot, ticker.getSnapshot);
}

/** Run a callback on every second without re-rendering. */
export function useSecondTick(callback: (now: number) => void, active = true): void {
  const onTick = useEffectEvent(callback);
  useEffect(() => {
    if (!active) return;
    return secondTicker.subscribe(() => onTick(secondTicker.getSnapshot()));
  }, [active]);
}

/** Run a callback on every animation frame while active. Pauses in hidden tabs. */
export function useFrame(callback: () => void, active = true): void {
  const onFrame = useEffectEvent(callback);
  useEffect(() => {
    if (!active) return;
    let id = requestAnimationFrame(function loop() {
      onFrame();
      id = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(id);
  }, [active]);
}
