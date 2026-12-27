import { Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { Button, IconButton } from "@/components/ui/Button";
import { sounds } from "@/services/audio/engine";
import { useSettings } from "@/store/settings";
import { useUi } from "@/store/ui";
import { SettingRow } from "./Rows";

/** Upload audio to use for alarms and timers. Files stay in this browser. */
export function CustomSounds() {
  const custom = useSettings((state) => state.customSounds);
  const set = useSettings((state) => state.set);
  const toast = useUi((state) => state.toast);
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const sound = await sounds.importFile(file);
      set("customSounds", [...useSettings.getState().customSounds, sound]);
      toast({ tone: "success", message: `Added ${sound.name}`, detail: "Choose it for any alarm or timer." });
    } catch (error) {
      toast({
        tone: "warning",
        message: "Sound not added",
        detail: error instanceof Error ? error.message : "The file could not be saved in this browser.",
      });
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  const onRemove = async (id: string, name: string) => {
    set("customSounds", useSettings.getState().customSounds.filter((sound) => sound.id !== id));
    await sounds.removeFile(id).catch(() => {});
    toast({ message: `Removed ${name}`, detail: "Anything using it will play Minute repeater instead." });
  };

  return (
    <>
      <SettingRow label="Your sounds" hint="MP3, WAV or M4A up to 10 MB. Stored only in this browser.">
        <input
          ref={input}
          type="file"
          accept="audio/*"
          aria-label="Upload a sound"
          tabIndex={-1}
          className="sr-only"
          onChange={(event) => void onFile(event.target.files?.[0])}
        />
        <Button size="sm" icon={Upload} disabled={busy} onClick={() => input.current?.click()}>
          {busy ? "Adding" : "Upload"}
        </Button>
      </SettingRow>
      {custom.map((sound) => (
        <div key={sound.id} className="flex items-center justify-between gap-3 py-2 pl-4 text-sm">
          <span className="truncate">{sound.name}</span>
          <IconButton
            icon={Trash2}
            size="sm"
            label={`Remove ${sound.name}`}
            className="hover:text-danger"
            onClick={() => void onRemove(sound.id, sound.name)}
          />
        </div>
      ))}
    </>
  );
}
