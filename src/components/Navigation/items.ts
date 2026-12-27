import {
  AlarmClock,
  Clock3,
  Globe,
  Hourglass,
  SlidersHorizontal,
  Target,
  Timer,
  type LucideIcon,
} from "lucide-react";
import type { PageId } from "@/types";

export interface NavItem {
  id: PageId;
  label: string;
  /** Shorter wording for the phone tab bar and narrow rail. */
  short: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = [
  { id: "clock", label: "Clock", short: "Clock", icon: Clock3 },
  { id: "alarms", label: "Alarms", short: "Alarms", icon: AlarmClock },
  { id: "timer", label: "Timer", short: "Timer", icon: Hourglass },
  { id: "stopwatch", label: "Stopwatch", short: "Stopwatch", icon: Timer },
  { id: "world", label: "World Clock", short: "World", icon: Globe },
  { id: "focus", label: "Focus", short: "Focus", icon: Target },
  { id: "settings", label: "Settings", short: "Settings", icon: SlidersHorizontal },
];
