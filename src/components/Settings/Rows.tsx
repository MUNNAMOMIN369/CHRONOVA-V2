import type { ReactNode } from "react";
import { cn } from "@/utils/cn";

export function SettingsGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-3 font-semibold">{title}</h2>
      <div className="divide-y divide-line border-y border-line">{children}</div>
    </section>
  );
}

interface SettingRowProps {
  label: string;
  hint?: ReactNode;
  children?: ReactNode;
  /** Put the control under the label instead of beside it. */
  stacked?: boolean;
}

export function SettingRow({ label, hint, children, stacked = false }: SettingRowProps) {
  return (
    <div className={cn("py-3.5", !stacked && "flex min-h-[3.75rem] items-center justify-between gap-5")}>
      <div className="min-w-0">
        <p className="text-[0.9375rem]">{label}</p>
        {hint && <p className="mt-0.5 text-sm text-pretty text-ink-mute">{hint}</p>}
      </div>
      {children && <div className={stacked ? "mt-3" : "shrink-0"}>{children}</div>}
    </div>
  );
}

export interface Swatch<T extends string> {
  value: T;
  name: string;
  background: string;
}

interface SwatchesProps<T extends string> {
  label: string;
  options: Swatch<T>[];
  value: T;
  onChange: (value: T) => void;
}

export function Swatches<T extends string>({ label, options, value, onChange }: SwatchesProps<T>) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          aria-label={option.name}
          title={option.name}
          onClick={() => onChange(option.value)}
          className={cn(
            "size-9 rounded-full border-[3px] border-bg transition-[box-shadow,transform] duration-200 active:scale-95",
            option.value === value
              ? "shadow-[0_0_0_2px_var(--ink)]"
              : "shadow-[0_0_0_1px_var(--line-strong)] hover:shadow-[0_0_0_2px_var(--line-strong)]",
          )}
          style={{ background: option.background }}
        />
      ))}
    </div>
  );
}
