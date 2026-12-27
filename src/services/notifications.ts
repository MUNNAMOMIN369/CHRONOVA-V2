import { useSettings } from "@/store/settings";
import { useUi } from "@/store/ui";
import { getReadyRegistration, getRegistration } from "./serviceWorker";

export type NotificationState = NotificationPermission | "unsupported";

export function readNotificationState(): NotificationState {
  return typeof Notification === "undefined" ? "unsupported" : Notification.permission;
}

export function refreshNotificationState(): NotificationState {
  const state = readNotificationState();
  useUi.getState().setNotificationPermission(state);
  return state;
}

/** Ask for permission. Must be called from a click. A refusal is a normal answer, not an error. */
export async function requestNotifications(): Promise<NotificationState> {
  if (readNotificationState() === "default") {
    try {
      await Notification.requestPermission();
    } catch {
      /* some embedded frames throw instead of answering */
    }
  }
  return refreshNotificationState();
}

interface AppNotification {
  title: string;
  body: string;
  /** Notifications with the same tag replace each other. */
  tag: string;
  /** Stay on screen until answered. */
  sticky?: boolean;
  /** Show it even though the page is in front. Used by the test in settings. */
  force?: boolean;
  actions?: { action: string; title: string }[];
  data?: Record<string, unknown>;
}

const isPageInFront = () => document.visibilityState === "visible" && document.hasFocus();

/** Show a system notification, unless the person is already looking at the page. */
export async function notify(notification: AppNotification): Promise<boolean> {
  if (!useSettings.getState().notifications || readNotificationState() !== "granted") return false;
  const { title, body, tag, sticky = false, force = false, actions, data } = notification;
  if (!force && isPageInFront()) return false;

  const options = { body, tag, requireInteraction: sticky, data, icon: "/icon-192.png" };

  const registration = getRegistration() ?? (await getReadyRegistration());
  if (registration) {
    try {
      await registration.showNotification(title, { ...options, actions } as NotificationOptions);
      return true;
    } catch {
      /* fall through to a page notification */
    }
  }
  try {
    const shown = new Notification(title, options);
    shown.onclick = () => {
      window.focus();
      shown.close();
    };
    return true;
  } catch {
    // Chrome on Android only allows notifications from a service worker.
    return false;
  }
}

export async function closeNotification(tag: string): Promise<void> {
  try {
    const shown = await (await getReadyRegistration())?.getNotifications({ tag });
    shown?.forEach((notification) => notification.close());
  } catch {
    /* already gone */
  }
}
