import { useEffect, useEffectEvent } from "react";
import { closeFullscreen, openFullscreen } from "@/services/fullscreen";
import { useSettings } from "@/store/settings";
import { useUi } from "@/store/ui";
import { useResolvedTheme } from "./useMedia";
import { navigate, PAGES } from "./useRoute";

export const SHORTCUTS: { keys: string[]; action: string }[] = [
  { keys: ["1", "7"], action: "Go to a page, in the order of the menu" },
  { keys: ["Space"], action: "Start, pause or resume the timer, stopwatch or focus session" },
  { keys: ["L"], action: "Record a lap" },
  { keys: ["R"], action: "Reset" },
  { keys: ["N"], action: "New alarm, timer or city" },
  { keys: ["F"], action: "Full screen clock" },
  { keys: ["T"], action: "Switch between dark and light" },
  { keys: ["S"], action: "Snooze a ringing alarm" },
  { keys: ["D"], action: "Dismiss a ringing alarm" },
  { keys: ["?"], action: "Show this list" },
];

/** Press the button on the current page that carries this shortcut, so both always do the same thing. */
function press(shortcut: string): boolean {
  const button = document.querySelector<HTMLButtonElement>(
    `main [data-shortcut="${shortcut}"]:not(:disabled)`,
  );
  button?.click();
  return button !== null;
}

export function useShortcuts(): void {
  const theme = useResolvedTheme();

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
    const target = event.target as HTMLElement;
    if (target.closest?.("input, textarea, select, [contenteditable]")) return;
    if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;

    const { setShortcutsOpen, fullscreen } = useUi.getState();
    const key = event.key.length === 1 ? event.key.toUpperCase() : event.key;

    if (key === "F") {
      event.preventDefault();
      if (fullscreen) closeFullscreen();
      else openFullscreen();
      return;
    }
    if (fullscreen) return;

    const page = PAGES[Number(key) - 1];
    if (page) navigate(page);
    else if (key === "T") useSettings.getState().set("theme", theme === "dark" ? "light" : "dark");
    else if (key === "?") setShortcutsOpen(true);
    else if (key === " ") {
      // A focused control already answers to Space itself.
      if (target.closest?.('button, a, [role="slider"]')) return;
      if (press("Space")) event.preventDefault();
    } else if (["L", "R", "N"].includes(key) && press(key)) event.preventDefault();
  });

  useEffect(() => {
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
