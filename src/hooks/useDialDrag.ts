import { useRef, type PointerEvent, type RefObject } from "react";
import { angleFromCenter, shortestDelta } from "@/utils/geometry";

interface DialDragOptions {
  /** Called on press with the pointer's angle. Returns the total turn to start from. */
  begin: (angle: number) => number;
  /** Total turn in degrees. Not limited to 360, so several turns can be told apart. */
  turn: (total: number, event: PointerEvent) => void;
  finish?: () => void;
  /** The browser took the gesture away, usually to scroll. */
  cancel?: () => void;
}

/**
 * Turn a dial by dragging round its centre.
 *
 * Small rotations are summed instead of reading the absolute angle, so passing
 * 12 o'clock carries on counting rather than jumping back to zero.
 */
export function useDialDrag(dial: RefObject<HTMLElement | null>, options: DialDragOptions) {
  const state = useRef<{ angle: number; total: number } | null>(null);

  const angleOf = (event: PointerEvent) =>
    angleFromCenter(event.clientX, event.clientY, dial.current!.getBoundingClientRect());

  return {
    onPointerDown(event: PointerEvent) {
      if (event.button !== 0 || !dial.current) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      const angle = angleOf(event);
      state.current = { angle, total: options.begin(angle) };
    },
    onPointerMove(event: PointerEvent) {
      const drag = state.current;
      if (!drag) return;
      const angle = angleOf(event);
      drag.total += shortestDelta(drag.angle, angle);
      drag.angle = angle;
      options.turn(drag.total, event);
    },
    onPointerUp() {
      if (!state.current) return;
      state.current = null;
      options.finish?.();
    },
    onPointerCancel() {
      if (!state.current) return;
      state.current = null;
      (options.cancel ?? options.finish)?.();
    },
  };
}
