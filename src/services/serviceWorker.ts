import { useUi } from "@/store/ui";

export interface AlarmActionMessage {
  type: "chronova:alarm-action";
  action: "snooze" | "dismiss";
  ringId: string;
}

let registration: ServiceWorkerRegistration | null = null;

export const getRegistration = () => (registration?.active ? registration : null);

/** Resolve a registration even when the scheduler starts before its setup promise completes. */
export async function getReadyRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (registration?.active) return registration;
  if (!canRegister()) return null;
  try {
    const ready = await navigator.serviceWorker.ready;
    registration = ready;
    return ready.active ? ready : null;
  } catch {
    return null;
  }
}

/** Skipped in development, on insecure origins and inside frames, where it cannot help. */
function canRegister(): boolean {
  try {
    return (
      import.meta.env.PROD &&
      "serviceWorker" in navigator &&
      window.isSecureContext &&
      window.top === window.self
    );
  } catch {
    return false;
  }
}

function linkManifest() {
  if (document.querySelector('link[rel="manifest"]')) return;
  const link = document.createElement("link");
  link.rel = "manifest";
  link.href = "/manifest.webmanifest";
  const icon = document.createElement("link");
  icon.rel = "apple-touch-icon";
  icon.href = "/apple-touch-icon.png";
  document.head.append(link, icon);
}

/**
 * The worker makes notifications actionable and lets the app open offline.
 * It cannot ring an alarm by itself: browsers do not run it on a schedule.
 */
export function startServiceWorker(onAlarmAction: (message: AlarmActionMessage) => void) {
  const { setWorker } = useUi.getState();
  if (!canRegister()) {
    setWorker("unavailable");
    return () => {};
  }

  const onMessage = (event: MessageEvent) => {
    const message = event.data as Partial<AlarmActionMessage> | undefined;
    if (message?.type === "chronova:alarm-action" && message.ringId && message.action) {
      onAlarmAction(message as AlarmActionMessage);
    }
  };
  navigator.serviceWorker.addEventListener("message", onMessage);

  navigator.serviceWorker
    .register("/sw.js")
    .then(() => navigator.serviceWorker.ready)
    .then((ready) => {
      registration = ready;
      setWorker("active");
      linkManifest();
    })
    .catch(() => setWorker("unavailable"));

  return () => navigator.serviceWorker.removeEventListener("message", onMessage);
}
