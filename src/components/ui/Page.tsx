import { ChevronDown } from "lucide-react";
import { useState, type ReactNode } from "react";
import { cn } from "@/utils/cn";

export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="mb-6 flex min-h-11 items-center justify-between gap-4 md:mb-8">
      <h1 className="text-2xl font-semibold tracking-tight [font-stretch:110%]">{title}</h1>
      {children && <div className="flex items-center gap-2">{children}</div>}
    </header>
  );
}

/** Every tool page has the same shape: its instrument on the left, its records on the right. */
export function InstrumentLayout({ instrument, children }: { instrument: ReactNode; children: ReactNode }) {
  return (
    <div className="grid items-start gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_25rem] xl:grid-cols-[minmax(0,1fr)_29rem]">
      <div className="flex min-w-0 flex-col items-center lg:sticky lg:top-9">{instrument}</div>
      <div className="mx-auto w-full max-w-xl min-w-0 space-y-8 lg:max-w-none">{children}</div>
    </div>
  );
}

export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-3 flex min-h-9 items-center justify-between gap-3">
      <h2 className="font-semibold">{children}</h2>
      {aside}
    </div>
  );
}

export function EmptyNote({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-card border border-dashed border-line-strong px-6 py-9 text-center">
      <p className="font-medium">{title}</p>
      <p className="mx-auto mt-1.5 max-w-xs text-sm text-pretty text-ink-mute">{children}</p>
    </div>
  );
}

interface HistoryListProps<T> {
  title: string;
  items: T[];
  render: (item: T) => ReactNode;
  getKey: (item: T) => string;
  onClear: () => void;
  initial?: number;
}

/** A quiet log. Shows the latest few, and the rest on request. Hidden while empty. */
export function HistoryList<T>({ title, items, render, getKey, onClear, initial = 4 }: HistoryListProps<T>) {
  const [expanded, setExpanded] = useState(false);
  if (items.length === 0) return null;
  const shown = expanded ? items : items.slice(0, initial);
  return (
    <section>
      <SectionTitle
        aside={
          <button
            type="button"
            onClick={onClear}
            className="-mr-2 rounded-full px-3 py-1.5 text-sm text-ink-mute transition-colors hover:bg-glass-strong hover:text-ink"
          >
            Clear
          </button>
        }
      >
        {title}
      </SectionTitle>
      <ul className="divide-y divide-line border-y border-line">
        {shown.map((item) => (
          <li key={getKey(item)} className="flex items-center justify-between gap-4 py-3 text-sm">
            {render(item)}
          </li>
        ))}
      </ul>
      {items.length > initial && (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((open) => !open)}
          className="mt-2 inline-flex items-center gap-1.5 rounded-full py-2 pr-3 text-sm text-ink-soft hover:text-ink"
        >
          {expanded ? "Show fewer" : `Show all ${items.length}`}
          <ChevronDown aria-hidden className={cn("size-4 transition-transform", expanded && "rotate-180")} />
        </button>
      )}
    </section>
  );
}
