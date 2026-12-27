import { useCallback, useEffect, useState, useSyncExternalStore, type RefObject } from "react";
import { useSettings } from "@/store/settings";
import type { ResolvedTheme } from "@/types";

export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** True when either the operating system or the in-app setting asks for less motion. */
export function useReducedMotion(): boolean {
  const setting = useSettings((state) => state.motion);
  const system = useMediaQuery("(prefers-reduced-motion: reduce)");
  return setting === "reduced" || (setting === "system" && system);
}

export function useResolvedTheme(): ResolvedTheme {
  const setting = useSettings((state) => state.theme);
  const light = useMediaQuery("(prefers-color-scheme: light)");
  if (setting === "system") return light ? "light" : "dark";
  return setting;
}

/** Rendered width of an element, for drawing in real pixels. */
export function useElementWidth(ref: RefObject<HTMLElement | null>, initial: number): number {
  const [width, setWidth] = useState(initial);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const next = Math.round(entry.contentRect.width);
      if (next > 0) setWidth(next);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}
