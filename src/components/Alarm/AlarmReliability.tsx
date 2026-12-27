import { BellOff, BellRing, Info, VolumeX } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { sounds } from "@/services/audio/engine";
import { requestNotifications } from "@/services/notifications";
import { useSettings } from "@/store/settings";
import { useUi } from "@/store/ui";

function Row({ icon: Icon, children, action }: { icon: typeof Info; children: ReactNode; action?: ReactNode }) {
  return (
    <li className="flex items-center gap-3.5 py-3.5">
      <Icon aria-hidden className="size-5 shrink-0 text-ink-mute" strokeWidth={1.8} />
      <p className="flex-1 text-sm text-pretty text-ink-soft">{children}</p>
      {action}
    </li>
  );
}

/** What a web page can and cannot promise about alarms, with the fixes that are possible. */
export function AlarmReliability() {
  const permission = useUi((state) => state.notificationPermission);
  const audio = useUi((state) => state.audio);
  const wanted = useSettings((state) => state.notifications);
  const set = useSettings((state) => state.set);

  return (
    <section aria-label="What to expect from alarms">
      <ul className="divide-y divide-line border-y border-line">
        <Row icon={Info}>
          Alarms ring while Chronova is open, even in a background tab. They cannot ring once the
          browser is closed or the device is asleep, so keep a backup for anything critical.
        </Row>
        {audio === "locked" && (
          <Row
            icon={VolumeX}
            action={
              <Button size="sm" onClick={() => void sounds.unlock()}>
                Enable sound
              </Button>
            }
          >
            Your browser keeps this page silent until you click it once.
          </Row>
        )}
        {permission === "default" && (
          <Row
            icon={BellRing}
            action={
              <Button
                size="sm"
                onClick={() => {
                  set("notifications", true);
                  void requestNotifications();
                }}
              >
                Allow
              </Button>
            }
          >
            Allow notifications to see alarms while you work in another tab or app.
          </Row>
        )}
        {permission === "denied" && (
          <Row icon={BellOff}>
            Notifications are blocked for this site. You can allow them in your browser&rsquo;s site
            settings. Alarms still ring with sound.
          </Row>
        )}
        {permission === "granted" && !wanted && (
          <Row
            icon={BellOff}
            action={
              <Button size="sm" onClick={() => set("notifications", true)}>
                Turn on
              </Button>
            }
          >
            Notifications are switched off in settings.
          </Row>
        )}
      </ul>
    </section>
  );
}
