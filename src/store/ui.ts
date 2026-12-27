import { create } from "zustand";
import { createId } from "@/utils/id";

export type ToastTone = "neutral" | "success" | "warning";

export interface Toast {
  id: string;
  message: string;
  detail?: string;
  tone: ToastTone;
  action?: { label: string; run: () => void };
  durationMs: number;
}

export type AudioStatus = "locked" | "ready" | "unsupported";
export type WorkerStatus = "pending" | "active" | "unavailable";

interface UiState {
  toasts: Toast[];
  fullscreen: boolean;
  shortcutsOpen: boolean;
  alarmEditor: { open: boolean; alarmId: string | null };
  audio: AudioStatus;
  worker: WorkerStatus;
  notificationPermission: NotificationPermission | "unsupported";

  toast: (toast: { message: string } & Partial<Omit<Toast, "id" | "message">>) => string;
  dismissToast: (id: string) => void;
  setFullscreen: (open: boolean) => void;
  setShortcutsOpen: (open: boolean) => void;
  openAlarmEditor: (alarmId?: string | null) => void;
  closeAlarmEditor: () => void;
  setAudio: (audio: AudioStatus) => void;
  setWorker: (worker: WorkerStatus) => void;
  setNotificationPermission: (state: NotificationPermission | "unsupported") => void;
}

/** Session-only interface state. Nothing here is persisted. */
export const useUi = create<UiState>()((set) => ({
  toasts: [],
  fullscreen: false,
  shortcutsOpen: false,
  alarmEditor: { open: false, alarmId: null },
  audio: "locked",
  worker: "pending",
  notificationPermission: "default",

  toast: ({ message, detail, tone = "neutral", action, durationMs = action ? 7_000 : 4_500 }) => {
    const id = createId();
    set((state) => ({
      toasts: [...state.toasts, { id, message, detail, tone, action, durationMs }].slice(-3),
    }));
    return id;
  },
  dismissToast: (id) =>
    set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) })),
  setFullscreen: (fullscreen) => set({ fullscreen }),
  setShortcutsOpen: (shortcutsOpen) => set({ shortcutsOpen }),
  openAlarmEditor: (alarmId = null) => set({ alarmEditor: { open: true, alarmId } }),
  closeAlarmEditor: () => set({ alarmEditor: { open: false, alarmId: null } }),
  setAudio: (audio) => set({ audio }),
  setWorker: (worker) => set({ worker }),
  setNotificationPermission: (notificationPermission) => set({ notificationPermission }),
}));
