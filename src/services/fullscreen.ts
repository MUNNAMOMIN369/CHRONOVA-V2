import { useUi } from "@/store/ui";

/**
 * Open the full screen clock. Call it straight from a click or key press:
 * browsers refuse full screen requests that arrive any later.
 *
 * The whole document goes full screen, not just the clock, so a ringing alarm
 * can still appear on top. Where the browser has no full screen mode (iPhone),
 * the clock simply covers the page.
 */
export async function openFullscreen(): Promise<void> {
  try {
    await document.documentElement.requestFullscreen?.();
  } catch {
    // Unsupported or refused full screen requests still use the in-page fallback.
  }
  useUi.getState().setFullscreen(true);
}

export function closeFullscreen(): void {
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  useUi.getState().setFullscreen(false);
}
