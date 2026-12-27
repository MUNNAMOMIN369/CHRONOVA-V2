import type { LucideIcon } from "lucide-react";
import { cn } from "@/utils/cn";

type Tone = "start" | "pause" | "plain";

const TONES: Record<Tone, string> = {
  start: "bg-accent text-accent-on group-hover:brightness-110 shadow-[inset_0_1px_0_rgb(255_255_255/0.28)]",
  pause: "bg-ink text-bg group-hover:opacity-90",
  plain: "border border-line bg-glass-strong text-ink group-hover:border-line-strong",
};

interface ControlButtonProps {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  tone?: Tone;
  disabled?: boolean;
  /** Keyboard shortcut, shown in the tooltip. */
  hint?: string;
}

/** The pushers beside a dial. The main one is larger and changes colour with what it will do. */
export function ControlButton({ icon: Icon, label, onClick, tone = "plain", disabled, hint }: ControlButtonProps) {
  const main = tone !== "plain";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      data-shortcut={hint}
      title={hint ? `${label} (${hint})` : label}
      className="group flex w-20 flex-col items-center gap-2 rounded-3xl disabled:pointer-events-none disabled:opacity-35"
    >
      <span
        className={cn(
          "grid place-items-center rounded-full transition-[background-color,border-color,filter,opacity,transform] duration-200 ease-settle group-active:scale-95",
          main ? "size-[4.5rem]" : "my-2 size-14",
          TONES[tone],
        )}
      >
        <Icon
          aria-hidden
          className={main ? "size-7" : "size-[1.35rem]"}
          strokeWidth={1.9}
          fill={main ? "currentColor" : "none"}
        />
      </span>
      <span className={cn("text-sm", main ? "font-semibold" : "text-ink-soft")}>{label}</span>
    </button>
  );
}
