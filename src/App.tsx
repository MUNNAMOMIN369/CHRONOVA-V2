import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import type { ComponentType } from "react";
import { AlarmEditor } from "@/components/Alarm/AlarmEditor";
import { AlarmOverlay } from "@/components/Alarm/AlarmOverlay";
import { FullscreenClock } from "@/components/Clock/FullscreenClock";
import { DocumentTitle, ScreenLock, SoundLockedNotice } from "@/components/Navigation/AppStatus";
import { MobileHeader, Rail, TabBar } from "@/components/Navigation/Navigation";
import { ShortcutsDialog } from "@/components/Navigation/ShortcutsDialog";
import { TimerAlerts } from "@/components/Timer/TimerAlerts";
import { Toaster } from "@/components/ui/Toaster";
import { useAppLifecycle } from "@/hooks/useAppLifecycle";
import { useReducedMotion } from "@/hooks/useMedia";
import { useRoute } from "@/hooks/useRoute";
import { useShortcuts } from "@/hooks/useShortcuts";
import { AlarmsPage } from "@/pages/AlarmsPage";
import { ClockPage } from "@/pages/ClockPage";
import { FocusPage } from "@/pages/FocusPage";
import { SettingsPage } from "@/pages/SettingsPage";
import { StopwatchPage } from "@/pages/StopwatchPage";
import { TimerPage } from "@/pages/TimerPage";
import { WorldPage } from "@/pages/WorldPage";
import type { PageId } from "@/types";

const PAGES: Record<PageId, ComponentType> = {
  clock: ClockPage,
  alarms: AlarmsPage,
  timer: TimerPage,
  stopwatch: StopwatchPage,
  world: WorldPage,
  focus: FocusPage,
  settings: SettingsPage,
};

export default function App() {
  const page = useRoute();
  const reduced = useReducedMotion();
  useAppLifecycle();
  useShortcuts();
  const Page = PAGES[page];

  return (
    <MotionConfig reducedMotion={reduced ? "always" : "never"}>
      <DocumentTitle page={page} />
      <ScreenLock />
      <button
        type="button"
        onClick={() => document.getElementById("main")?.focus()}
        className="sr-only z-50 rounded-full bg-accent px-5 py-2.5 font-semibold text-accent-on focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </button>
      <Rail page={page} />
      <MobileHeader page={page} />
      <main
        id="main"
        tabIndex={-1}
        className="mx-auto max-w-[96rem] px-5 pt-3 pb-[calc(6rem+env(safe-area-inset-bottom))] outline-none md:flex md:min-h-dvh md:flex-col md:py-9 md:pr-10 md:pl-34"
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={page}
            className="md:flex md:flex-1 md:flex-col"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
          >
            <Page />
          </motion.div>
        </AnimatePresence>
      </main>
      <TabBar page={page} />

      <SoundLockedNotice page={page} />
      <FullscreenClock />
      <AlarmEditor />
      <ShortcutsDialog />
      <TimerAlerts />
      <AlarmOverlay />
      <Toaster />
    </MotionConfig>
  );
}
