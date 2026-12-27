import { getAccent } from "@/data/appearance";
import type { AccentId, ResolvedTheme } from "@/types";

const PAGE_COLOR: Record<ResolvedTheme, string> = { dark: "#0b0b0d", light: "#e9ebee" };

/** Push the chosen look onto the document root, where the stylesheet picks it up. */
export function applyAppearance(theme: ResolvedTheme, accentId: AccentId, reduced: boolean): void {
  const root = document.documentElement;
  const shade = getAccent(accentId)[theme];
  root.dataset.theme = theme;
  root.dataset.motion = reduced ? "reduced" : "full";
  root.style.setProperty("--accent", shade.fill);
  root.style.setProperty("--accent-text", shade.text);
  root.style.setProperty("--accent-on", shade.on);
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", PAGE_COLOR[theme]);
}
