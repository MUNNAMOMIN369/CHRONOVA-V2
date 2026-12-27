import { useSyncExternalStore } from "react";
import type { PageId } from "@/types";

export const PAGES: readonly PageId[] = [
  "clock",
  "alarms",
  "timer",
  "stopwatch",
  "world",
  "focus",
  "settings",
];

const read = (): PageId => {
  const id = window.location.hash.replace(/^#\/?/, "") as PageId;
  return PAGES.includes(id) ? id : "clock";
};

const subscribe = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};

/** Hash routes survive a refresh and work with the back button on any static host. */
export const useRoute = (): PageId => useSyncExternalStore(subscribe, read, read);

export const hrefFor = (page: PageId) => (page === "clock" ? "#/" : `#/${page}`);

export const navigate = (page: PageId) => {
  window.location.hash = hrefFor(page);
};
