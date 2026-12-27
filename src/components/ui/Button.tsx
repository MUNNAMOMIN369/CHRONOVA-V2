import type { LucideIcon } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/utils/cn";

type Variant = "primary" | "glass" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const VARIANTS: Record<Variant, string> = {
  primary:
    "bg-accent text-accent-on font-semibold hover:brightness-110 active:brightness-95 shadow-[inset_0_1px_0_rgb(255_255_255/0.28)]",
  glass:
    "border border-line bg-glass-strong text-ink hover:border-line-strong active:bg-glass backdrop-blur-xl",
  ghost: "text-ink-soft hover:bg-glass-strong hover:text-ink",
  danger: "text-danger hover:bg-[color-mix(in_oklab,var(--danger)_14%,transparent)]",
};

const SHARED =
  "inline-flex shrink-0 items-center justify-center rounded-full transition-[background-color,border-color,color,filter,transform] duration-200 ease-settle active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  icon?: LucideIcon;
  children: ReactNode;
}

export function Button({
  variant = "glass",
  size = "md",
  icon: Icon,
  children,
  className,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        SHARED,
        "gap-2 whitespace-nowrap font-medium",
        size === "sm" && "h-9 px-4 text-sm",
        size === "md" && "h-11 px-5 text-[0.9375rem]",
        size === "lg" && "h-13 px-7 text-base",
        VARIANTS[variant],
        className,
      )}
      {...props}
    >
      {Icon && <Icon aria-hidden className="-ml-1 size-[1.15em]" strokeWidth={2} />}
      {children}
    </button>
  );
}

interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  icon: LucideIcon;
  /** Required: an icon alone says nothing to a screen reader. Doubles as the tooltip. */
  label: string;
  variant?: Variant;
  size?: Size;
}

export function IconButton({
  icon: Icon,
  label,
  variant = "ghost",
  size = "md",
  className,
  type = "button",
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        SHARED,
        size === "sm" && "size-9",
        size === "md" && "size-11",
        size === "lg" && "size-13",
        VARIANTS[variant],
        className,
      )}
      {...props}
    >
      <Icon
        aria-hidden
        className={size === "sm" ? "size-4" : size === "md" ? "size-5" : "size-6"}
        strokeWidth={1.9}
      />
    </button>
  );
}
