import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { sanitizeSettings, useSettings } from "@/store/settings";
import { useUi } from "@/store/ui";
import { SettingRow } from "./Rows";

const KEYS = ["settings", "alarms", "timers", "stopwatch", "world", "focus"].map((name) => `chronova:${name}`);

/** Clear storage, then reload so every part of the app starts from its defaults. */
function eraseEverything() {
  try {
    for (const key of KEYS) localStorage.removeItem(key);
    indexedDB.deleteDatabase("chronova");
  } finally {
    window.location.hash = "#/";
    window.location.reload();
  }
}

export function DataSettings() {
  const reset = useSettings((state) => state.reset);
  const toast = useUi((state) => state.toast);
  const [confirming, setConfirming] = useState(false);

  const resetSettings = () => {
    const before = sanitizeSettings(useSettings.getState());
    reset();
    toast({
      message: "Settings are back to their defaults",
      action: { label: "Undo", run: () => useSettings.setState(before) },
    });
  };

  return (
    <>
      <SettingRow label="Reset settings" hint="Alarms, timers and history are kept.">
        <Button size="sm" onClick={resetSettings}>
          Reset
        </Button>
      </SettingRow>
      <SettingRow label="Erase everything" hint="Everything Chronova knows is stored in this browser and nowhere else.">
        <Button size="sm" variant="danger" onClick={() => setConfirming(true)}>
          Erase
        </Button>
      </SettingRow>
      <Dialog open={confirming} onClose={() => setConfirming(false)} title="Erase everything?" className="md:w-[27rem]">
        <div className="px-6 pt-2 pb-6 md:px-7">
          <p className="text-ink-soft">
            This deletes your alarms, timers, laps, cities, focus history, uploaded sounds and settings.
            It cannot be undone.
          </p>
          <div className="mt-6 flex justify-end gap-2">
            <Button data-autofocus onClick={() => setConfirming(false)}>
              Keep my data
            </Button>
            <Button variant="danger" onClick={eraseEverything}>
              Erase everything
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
