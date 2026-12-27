import { motion } from "framer-motion";
import { Keyboard, Moon, SlidersHorizontal, Sun } from "lucide-react";
import { IconButton } from "@/components/ui/Button";
import { useResolvedTheme } from "@/hooks/useMedia";
import { hrefFor } from "@/hooks/useRoute";
import { useSettings } from "@/store/settings";
import { useUi } from "@/store/ui";
import type { PageId } from "@/types";
import { cn } from "@/utils/cn";
import { NAV_ITEMS } from "./items";

/** The maker's mark: a case and a single seconds hand. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <circle cx="20" cy="20" r="14.5" fill="none" stroke="currentColor" strokeWidth="3.2" />
      <path d="M15.6 27.4 30 5.6" stroke="var(--accent)" strokeWidth="3.6" strokeLinecap="round" />
    </svg>
  );
}

export function ThemeToggle() {
  const theme = useResolvedTheme();
  const set = useSettings((state) => state.set);
  const next = theme === "dark" ? "light" : "dark";
  return (
    <IconButton
      icon={theme === "dark" ? Sun : Moon}
      label={`Switch to ${next} mode`}
      onClick={() => set("theme", next)}
    />
  );
}

export function Rail({ page }: { page: PageId }) {
  const setShortcutsOpen = useUi((state) => state.setShortcutsOpen);
  return (
    <nav
      aria-label="Main"
      className="fixed inset-y-0 left-0 z-20 hidden w-24 flex-col items-center border-r border-line py-6 md:flex"
    >
      <a href={hrefFor("clock")} className="rounded-xl p-1.5 text-ink" aria-label="Chronova, go to clock">
        <Mark className="size-9" />
      </a>

      <ul className="my-auto flex w-full flex-col gap-1 py-4">
        {NAV_ITEMS.map(({ id, short, label, icon: Icon }) => {
          const active = id === page;
          return (
            <li key={id} className="relative">
              {active && (
                <motion.span
                  layoutId="rail-pip"
                  className="absolute top-1/2 left-0 h-7 w-[3px] -translate-y-1/2 rounded-r-full bg-accent"
                  transition={{ type: "spring", stiffness: 520, damping: 42 }}
                />
              )}
              <a
                href={hrefFor(id)}
                aria-current={active ? "page" : undefined}
                aria-label={label}
                className={cn(
                  "mx-auto flex h-[clamp(3rem,8.2vh,4.1rem)] w-[4.75rem] flex-col items-center justify-center gap-1.5 rounded-2xl transition-colors duration-200",
                  active ? "text-ink" : "text-ink-mute hover:bg-glass-strong hover:text-ink",
                )}
              >
                <Icon
                  aria-hidden
                  className={cn("size-[1.35rem]", active && "text-accent-text")}
                  strokeWidth={1.8}
                />
                <span className="text-[0.6875rem] leading-none font-medium [font-stretch:92%]">
                  {short}
                </span>
              </a>
            </li>
          );
        })}
      </ul>

      <div className="flex flex-col items-center">
        <IconButton
          icon={Keyboard}
          label="Keyboard shortcuts"
          onClick={() => setShortcutsOpen(true)}
          className="[@media(max-height:720px)]:hidden"
        />
        <ThemeToggle />
      </div>
    </nav>
  );
}

export function MobileHeader({ page }: { page: PageId }) {
  return (
    <header className="flex items-center justify-between px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-1 md:hidden">
      <a href={hrefFor("clock")} className="flex items-center gap-2.5 text-ink" aria-label="Chronova, go to clock">
        <Mark className="size-7" />
        <span className="text-[0.9375rem] font-semibold tracking-wide [font-stretch:116%]">Chronova</span>
      </a>
      <div className="-mr-2.5 flex">
        <ThemeToggle />
        <a
          href={hrefFor("settings")}
          aria-label="Settings"
          aria-current={page === "settings" ? "page" : undefined}
          className={cn(
            "grid size-11 place-items-center rounded-full",
            page === "settings" ? "text-accent-text" : "text-ink-soft",
          )}
        >
          <SlidersHorizontal aria-hidden className="size-5" strokeWidth={1.9} />
        </a>
      </div>
    </header>
  );
}

export function TabBar({ page }: { page: PageId }) {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-bg/80 pb-[env(safe-area-inset-bottom)] backdrop-blur-2xl md:hidden"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-6 px-1">
        {NAV_ITEMS.filter(({ id }) => id !== "settings").map(({ id, short, label, icon: Icon }) => {
          const active = id === page;
          return (
            <li key={id} className="relative">
              {active && (
                <motion.span
                  layoutId="tab-pip"
                  className="absolute inset-x-0 top-0 mx-auto h-[3px] w-7 rounded-b-full bg-accent"
                  transition={{ type: "spring", stiffness: 520, damping: 42 }}
                />
              )}
              <a
                href={hrefFor(id)}
                aria-current={active ? "page" : undefined}
                aria-label={label}
                className={cn(
                  "flex h-16 flex-col items-center justify-center gap-1.5",
                  active ? "text-ink" : "text-ink-mute",
                )}
              >
                <Icon
                  aria-hidden
                  className={cn("size-[1.35rem]", active && "text-accent-text")}
                  strokeWidth={1.8}
                />
                <span className="text-[0.6875rem] leading-none font-medium [font-stretch:80%]">
                  {short}
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
