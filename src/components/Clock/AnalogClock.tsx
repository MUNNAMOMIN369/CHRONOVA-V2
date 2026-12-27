import { motion, useSpring } from "framer-motion";
import {
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from "react";
import { getAccent, getFace, getHandFinish } from "@/data/appearance";
import { useReducedMotion, useResolvedTheme } from "@/hooks/useMedia";
import { useFrame, useSecondTick } from "@/hooks/useNow";
import type { ClockAppearance } from "@/hooks/usePreferences";
import { cn } from "@/utils/cn";
import { clamp, shortestDelta } from "@/utils/geometry";
import { getHandAngles, secondHandAngle, type HandAngles } from "@/utils/time";
import { DialDetails, DialPrint } from "./DialPrint";
import { Hands } from "./Hands";
import { OrbitDial } from "./OrbitDial";

/** Ten past ten: how watches are set when they are shown for sale. */
export const SHOWROOM: HandAngles = { hour: 305, minute: 60, second: 211 };

const INTRO_MS = 1_300;
const REST_LIGHT = -34;
/** The hands travel from the showroom position to the real time once per visit. */
let introStartedAt = 0;

interface AnalogClockProps {
  appearance: ClockAppearance;
  timeZone: string;
  /** Fixed hands, for previews. */
  frozen?: HandAngles;
  intro?: boolean;
  /** Hide the maker's name, date window and AM/PM. */
  plain?: boolean;
  /** Let the brushed dial follow the pointer. */
  reactive?: boolean;
  label?: string;
  className?: string;
  children?: ReactNode;
}

export function AnalogClock({
  appearance,
  timeZone,
  frozen,
  intro = false,
  plain = false,
  reactive = false,
  label,
  className,
  children,
}: AnalogClockProps) {
  const root = useRef<HTMLDivElement>(null);
  const theme = useResolvedTheme();
  const reduced = useReducedMotion();
  const face = getFace(appearance.face);
  const [lit, shade] = getHandFinish(appearance.handColor).tones[theme];
  const { showSeconds, secondMotion } = appearance;
  const light = useSpring(REST_LIGHT, { stiffness: 60, damping: 18 });

  const paint = (ts: number) => {
    const element = root.current;
    if (!element) return;
    const angles = frozen ?? getHandAngles(ts, timeZone);
    let { hour, minute } = angles;
    let second = frozen
      ? frozen.second
      : reduced
        ? Math.floor(angles.second / 6) * 6
        : secondHandAngle(ts, secondMotion);

    if (intro && !frozen && !reduced) {
      if (introStartedAt === 0) introStartedAt = performance.now();
      const t = clamp((performance.now() - introStartedAt) / INTRO_MS, 0, 1);
      if (t < 1) {
        const eased = 1 - (1 - t) ** 4;
        const blend = (from: number, to: number) => from + shortestDelta(from, to) * eased;
        hour = blend(SHOWROOM.hour, hour);
        minute = blend(SHOWROOM.minute, minute);
        second = blend(SHOWROOM.second, second);
      }
    }

    const turn = (kind: string, degrees: number) => {
      const value = `rotate(${degrees.toFixed(3)}deg)`;
      for (const hand of element.querySelectorAll<HTMLElement>(`[data-hand="${kind}"]`)) {
        if (hand.style.transform !== value) hand.style.transform = value;
      }
    };
    turn("hour", hour);
    turn("minute", minute);
    turn("second", second);
  };

  // Paint before the browser shows the first frame, and again when the face changes.
  useLayoutEffect(() => paint(Date.now()));
  useFrame(() => paint(Date.now()), !frozen && !reduced);
  useSecondTick((now) => paint(now), !frozen && reduced);

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!reactive || reduced || event.pointerType !== "mouse") return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    light.set(REST_LIGHT + x * 80 - y * 36);
  };

  const secondColor =
    appearance.secondHandColor === "accent"
      ? "var(--accent)"
      : getAccent(appearance.secondHandColor)[theme].fill;
  const trail =
    face.markers === "bar" ? { "--in": "90.4%", "--out": "97.4%" } : undefined;

  return (
    <div
      ref={root}
      className={cn("dial", className)}
      style={{ "--second": secondColor } as CSSProperties}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      onPointerMove={onPointerMove}
      onPointerLeave={() => light.set(REST_LIGHT)}
    >
      <div className="dial-bezel" />
      <div className="dial-plate">
        <motion.div className="dial-sunray" style={{ rotate: light }} />
      </div>
      {face.hands === "orbit" ? (
        <OrbitDial
          timeZone={timeZone}
          frozen={frozen}
          showSeconds={showSeconds}
          secondMotion={reduced ? "tick" : secondMotion}
          still={reduced}
          plain={plain}
        />
      ) : (
        <>
          <DialPrint face={face} numerals={appearance.numerals} />
          {!plain && <DialDetails timeZone={timeZone} />}
          {showSeconds && (
            <div className="dial-trail" style={trail as CSSProperties}>
              <div data-hand="second" />
            </div>
          )}
          <Hands style={face.hands} showSeconds={showSeconds} lit={lit} shade={shade} />
        </>
      )}
      <div className="dial-crystal" />
      {children}
    </div>
  );
}
