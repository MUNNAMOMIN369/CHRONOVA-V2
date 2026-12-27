import { useState } from "react";
import { cn } from "@/utils/cn";
import { clamp } from "@/utils/geometry";

interface TimeInputProps {
  label: string;
  value: number;
  /** Show two digits even below ten. */
  pad?: boolean;
  active?: boolean;
  min: number;
  max: number;
  onActivate?: () => void;
  onChange: (value: number) => void;
  onEnter?: () => void;
  className?: string;
}

/**
 * Two large digits you can type into. Anything in range applies at once;
 * anything out of range is brought back in when the field loses focus.
 */
export function TimeInput({
  label,
  value,
  pad = true,
  active = false,
  min,
  max,
  onActivate,
  onChange,
  onEnter,
  className,
}: TimeInputProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = pad ? String(value).padStart(2, "0") : String(value);

  const commit = () => {
    const next = Number.parseInt(draft ?? "", 10);
    if (Number.isFinite(next)) onChange(clamp(next, min, max));
    setDraft(null);
  };

  return (
    <input
      type="text"
      inputMode="numeric"
      autoComplete="off"
      aria-label={label}
      value={draft ?? shown}
      onFocus={(event) => {
        onActivate?.();
        event.target.select();
      }}
      onChange={(event) => {
        const text = event.target.value.replace(/\D/g, "").slice(-2);
        setDraft(text);
        const next = Number.parseInt(text, 10);
        if (Number.isFinite(next) && next >= min && next <= max) onChange(next);
      }}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter" && onEnter) {
          event.preventDefault();
          commit();
          onEnter();
          return;
        }
        const step = event.key === "ArrowUp" ? 1 : event.key === "ArrowDown" ? -1 : 0;
        if (!step) return;
        event.preventDefault();
        setDraft(null);
        onChange(value + step > max ? min : value + step < min ? max : value + step);
      }}
      className={cn(
        "w-[1.72em] rounded-2xl bg-transparent py-1.5 text-center transition-colors outline-offset-0",
        active ? "bg-glass-strong text-accent-text" : "text-ink hover:bg-glass",
        className,
      )}
    />
  );
}
