import { useState } from "react";
import { getFocusRemaining, useFocus } from "@/store/focus";
import { getRemaining } from "@/store/timers";
import type { CountdownTimer } from "@/types";
import { SECOND } from "@/utils/time";
import { useFrame } from "./useNow";

const wholeSeconds = (ms: number) => Math.ceil(ms / SECOND) * SECOND;

/** Re-render whenever `read` gives a new value, checking on every frame while active. */
function useLiveValue(read: () => number, active: boolean): number {
  const [, setValue] = useState(read);
  useFrame(() => setValue(read()), active);
  return read();
}

/**
 * Time left in whole seconds. Checked on every frame but re-rendered only when
 * the figure changes, so it turns over exactly when the timer's own second ends
 * instead of on the wall clock's.
 */
export function useCountdown(timer: CountdownTimer | undefined): number {
  return useLiveValue(
    () => (timer ? wholeSeconds(getRemaining(timer, Date.now())) : 0),
    timer?.status === "running",
  );
}

/** The same for the focus session in progress. */
export function useFocusCountdown(): number {
  const focus = useFocus();
  return useLiveValue(
    () => wholeSeconds(getFocusRemaining(focus, Date.now())),
    focus.status === "running",
  );
}
