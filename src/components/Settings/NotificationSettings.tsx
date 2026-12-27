import { Button } from "@/components/ui/Button";
import { Switch } from "@/components/ui/Controls";
import { notify, requestNotifications, type NotificationState } from "@/services/notifications";
import { useSettings } from "@/store/settings";
import { useUi } from "@/store/ui";
import { SettingRow } from "./Rows";

const STATUS: Record<NotificationState, string> = {
  granted: "Shown when an alarm, timer or session ends while you are in another tab or app.",
  default: "Your browser will ask for permission first.",
  denied: "Blocked for this site. Allow them in your browser\u2019s site settings, then come back.",
  unsupported: "This browser does not offer notifications here. Alarms still ring in the page.",
};

export function NotificationSettings() {
  const permission = useUi((state) => state.notificationPermission);
  const worker = useUi((state) => state.worker);
  const toast = useUi((state) => state.toast);
  const enabled = useSettings((state) => state.notifications);
  const set = useSettings((state) => state.set);
  const on = enabled && permission === "granted";

  const toggle = async (next: boolean) => {
    set("notifications", next);
    if (next && permission === "default") {
      const answer = await requestNotifications();
      if (answer !== "granted") {
        toast({ message: "Notifications stay off", detail: "Alarms and timers still ring in the page." });
      }
    }
  };

  const test = async () => {
    const shown = await notify({
      title: "Chronova",
      body: "Notifications are working.",
      tag: "test",
      force: true,
    });
    if (!shown) toast({ tone: "warning", message: "The browser did not show the notification" });
  };

  return (
    <>
      <SettingRow label="Notifications" hint={STATUS[permission]}>
        <Switch
          checked={on}
          label="Notifications"
          disabled={permission === "denied" || permission === "unsupported"}
          onChange={(next) => void toggle(next)}
        />
      </SettingRow>
      {on && (
        <SettingRow
          label="Try it"
          hint={
            worker === "active"
              ? "Alarm notifications include Snooze and Dismiss buttons."
              : "Snooze and Dismiss buttons need the installed or deployed app."
          }
        >
          <Button size="sm" onClick={() => void test()}>
            Send a test
          </Button>
        </SettingRow>
      )}
      <SettingRow
        label="What alarms need"
        hint="Chronova has to be open, in a tab or as an installed app. A background tab is fine. No website can ring once the browser is closed or the device is asleep; alarms missed that way are listed when you return."
      />
    </>
  );
}
