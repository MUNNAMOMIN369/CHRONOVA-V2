import { useShallow } from "zustand/react/shallow";
import { useNow } from "@/hooks/useNow";
import { useSettings } from "@/store/settings";
import type { Settings } from "@/types";
import { resolveTimeZone } from "@/utils/time";

export type ClockAppearance = Pick<
  Settings,
  "face" | "numerals" | "handColor" | "secondHandColor" | "showSeconds" | "secondMotion"
>;

export function useClockAppearance(): ClockAppearance {
  return useSettings(
    useShallow(({ face, numerals, handColor, secondHandColor, showSeconds, secondMotion }) => ({
      face,
      numerals,
      handColor,
      secondHandColor,
      showSeconds,
      secondMotion,
    })),
  );
}

/** The zone the main clock runs in. Rechecked every minute, so travel is noticed. */
export function useTimeZone(): string {
  const setting = useSettings((state) => state.timeZone);
  useNow("minute");
  return resolveTimeZone(setting);
}
