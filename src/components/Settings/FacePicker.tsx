import { AnalogClock, SHOWROOM } from "@/components/Clock/AnalogClock";
import { FACES } from "@/data/appearance";
import { useClockAppearance } from "@/hooks/usePreferences";
import { useSettings } from "@/store/settings";
import { cn } from "@/utils/cn";

/** Real faces drawn small, wearing the current colours, all set to ten past ten. */
export function FacePicker() {
  const appearance = useClockAppearance();
  const setFace = useSettings((state) => state.setFace);
  return (
    <div role="group" aria-label="Clock face" className="grid grid-cols-3 gap-x-3 gap-y-4">
      {FACES.map((face) => {
        const selected = face.id === appearance.face;
        return (
          <button
            key={face.id}
            type="button"
            aria-pressed={selected}
            aria-label={`${face.name}: ${face.blurb}`}
            onClick={() => setFace(face.id)}
            className="group flex flex-col items-center gap-2.5 rounded-2xl"
          >
            <span
              className={cn(
                "block w-full max-w-28 rounded-full p-1 transition-shadow duration-200",
                selected ? "shadow-[0_0_0_2px_var(--accent)]" : "group-hover:shadow-[0_0_0_2px_var(--line-strong)]",
              )}
            >
              <AnalogClock
                appearance={{ ...appearance, face: face.id, numerals: face.defaultNumerals, showSeconds: true }}
                timeZone="UTC"
                frozen={SHOWROOM}
                plain
              />
            </span>
            <span className={cn("text-sm", selected ? "font-semibold text-accent-text" : "text-ink-soft")}>
              {face.name}
            </span>
          </button>
        );
      })}
    </div>
  );
}
