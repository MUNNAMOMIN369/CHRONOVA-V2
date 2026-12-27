import { useSecondTick } from "@/hooks/useNow";
import { sounds } from "@/services/audio/engine";
import { useSettings } from "@/store/settings";

/** Ticks while a clock is on screen. Each tick is queued a second ahead on the audio clock. */
export function TickSound() {
  const enabled = useSettings((state) => state.tickSound);
  const volume = useSettings((state) => state.tickVolume);
  useSecondTick((now) => {
    if (document.visibilityState !== "visible") return;
    sounds.tick(1_000 - (Date.now() % 1_000), volume, (now / 1_000) % 2 === 0);
  }, enabled);
  return null;
}
