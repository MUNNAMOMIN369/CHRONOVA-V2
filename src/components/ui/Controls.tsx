import { motion } from "framer-motion";
import { ChevronDown, Minus, Plus } from "lucide-react";
import {
  useId,
  useState,
  type CSSProperties,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from "react";
import { cn } from "@/utils/cn";
import { clamp } from "@/utils/geometry";

/* ---------------------------------------------------------------- switch */

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
}

export function Switch({ checked, onChange, label, disabled }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative h-8 w-13 shrink-0 rounded-full border transition-colors duration-200 disabled:opacity-40",
        // Keeps the visible switch compact while giving fingers a full-size target.
        "before:absolute before:-inset-2 before:content-['']",
        checked ? "border-transparent bg-accent" : "border-line-strong bg-glass-strong",
      )}
    >
      <span
        className={cn(
          "absolute top-1/2 left-[3px] size-6 -translate-y-1/2 rounded-full bg-white shadow-[0_1px_4px_rgb(0_0_0/0.4)] transition-transform duration-200 ease-settle",
          checked && "translate-x-5",
        )}
      />
    </button>
  );
}

/* ------------------------------------------------------------- segmented */

export interface Option<T extends string> {
  value: T;
  label: string;
}

interface SegmentedProps<T extends string> {
  label: string;
  options: readonly Option<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  size?: "sm" | "md";
}

/** Radio buttons drawn as one strip, so arrow keys and screen readers work as expected. */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
  size = "md",
}: SegmentedProps<T>) {
  const name = useId();
  return (
    <fieldset className={cn("min-w-0", className)}>
      <legend className="sr-only">{label}</legend>
      <div className="flex rounded-full border border-line bg-glass p-1">
        {options.map((option) => {
          const checked = option.value === value;
          return (
            <label
              key={option.value}
              className={cn(
                "relative flex flex-1 items-center justify-center rounded-full px-3.5 text-center whitespace-nowrap transition-colors duration-200 select-none has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent-text",
                size === "sm" ? "h-8 text-[0.8125rem]" : "h-9 text-sm",
                checked ? "font-medium text-ink" : "text-ink-mute hover:text-ink",
              )}
            >
              {checked && (
                <motion.span
                  layoutId={`${name}-thumb`}
                  className="absolute inset-0 rounded-full border border-line-strong bg-glass-strong"
                  transition={{ type: "spring", stiffness: 560, damping: 44 }}
                />
              )}
              <input
                type="radio"
                name={name}
                value={option.value}
                checked={checked}
                onChange={() => onChange(option.value)}
                className="sr-only"
              />
              <span className="relative">{option.label}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/* ---------------------------------------------------------------- slider */

interface SliderProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "value"> {
  value: number;
  onChange: (value: number) => void;
  label: string;
}

export function Slider({ value, onChange, label, min = 0, max = 1, step = 0.01, className, ...props }: SliderProps) {
  const fill = ((value - Number(min)) / (Number(max) - Number(min))) * 100;
  return (
    <input
      type="range"
      aria-label={label}
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(event) => onChange(Number(event.target.value))}
      style={{ "--fill": `${fill}%` } as CSSProperties}
      className={cn("range", className)}
      {...props}
    />
  );
}

export const percent = (value: number) => `${Math.round(value * 100)}%`;

/* ---------------------------------------------------------------- select */

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  children: ReactNode;
}

export function Select({ label, children, className, ...props }: SelectProps) {
  return (
    <div className={cn("relative min-w-0", className)}>
      <select
        aria-label={label}
        className="h-11 w-full appearance-none truncate rounded-control border border-line bg-glass-strong pr-10 pl-4 text-[0.9375rem] text-ink transition-colors hover:border-line-strong [&_optgroup]:bg-solid [&_option]:bg-solid"
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-ink-mute"
      />
    </div>
  );
}

/* --------------------------------------------------------------- stepper */

interface StepperProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  unit?: string;
}

/** A number you can type or nudge. Whatever is typed is brought into range on leaving the field. */
export function Stepper({ label, value, onChange, min, max, step = 1, unit }: StepperProps) {
  const [draft, setDraft] = useState<string | null>(null);

  const commit = () => {
    if (draft === null) return;
    const parsed = Number.parseInt(draft, 10);
    if (Number.isFinite(parsed)) onChange(clamp(parsed, min, max));
    setDraft(null);
  };

  const nudge = (direction: 1 | -1) => {
    setDraft(null);
    onChange(clamp(value + direction * step, min, max));
  };

  const button =
    "grid size-9 place-items-center rounded-full text-ink-soft transition-colors hover:bg-glass-strong hover:text-ink disabled:pointer-events-none disabled:opacity-30";

  return (
    <div className="inline-flex h-11 items-center rounded-full border border-line bg-glass px-1">
      <button type="button" className={button} aria-label={`Decrease ${label}`} disabled={value <= min} onClick={() => nudge(-1)}>
        <Minus aria-hidden className="size-4" />
      </button>
      <label className="flex min-w-[4.5rem] items-baseline justify-center gap-1 text-[0.9375rem]">
        <input
          type="text"
          inputMode="numeric"
          aria-label={label}
          value={draft ?? value}
          onFocus={(event) => event.target.select()}
          onChange={(event) => setDraft(event.target.value.replace(/\D/g, "").slice(0, 3))}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === "Enter") commit();
            if (event.key === "ArrowUp") {
              event.preventDefault();
              nudge(1);
            }
            if (event.key === "ArrowDown") {
              event.preventDefault();
              nudge(-1);
            }
          }}
          className="tnum w-[2.2ch] rounded bg-transparent text-right font-medium outline-offset-4"
        />
        {unit && <span className="text-sm text-ink-mute">{unit}</span>}
      </label>
      <button type="button" className={button} aria-label={`Increase ${label}`} disabled={value >= max} onClick={() => nudge(1)}>
        <Plus aria-hidden className="size-4" />
      </button>
    </div>
  );
}

/* ----------------------------------------------------------------- field */

export function Field({
  label,
  aside,
  children,
  htmlFor,
}: {
  label: string;
  aside?: ReactNode;
  children: ReactNode;
  htmlFor?: string;
}) {
  const Label = htmlFor ? "label" : "p";
  return (
    <div>
      <div className="mb-2 flex min-h-6 items-center justify-between gap-3">
        <Label htmlFor={htmlFor} className="text-sm font-medium text-ink-soft">
          {label}
        </Label>
        {aside}
      </div>
      {children}
    </div>
  );
}

export function TextInput({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      type="text"
      className={cn(
        "h-11 w-full rounded-control border border-line bg-glass-strong px-4 text-[0.9375rem] text-ink transition-colors placeholder:text-ink-mute hover:border-line-strong",
        className,
      )}
      {...props}
    />
  );
}
