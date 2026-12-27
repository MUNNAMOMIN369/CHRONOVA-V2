import { Play, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { IconButton } from "@/components/ui/Button";
import { Select } from "@/components/ui/Controls";
import { sounds, type Playback } from "@/services/audio/engine";
import { BUILT_IN_SOUNDS } from "@/services/audio/synth";
import { useSettings } from "@/store/settings";
import type { SoundId } from "@/types";

const PREVIEW_MS = 6_000;

interface SoundPickerProps {
  label: string;
  value: SoundId;
  volume: number;
  onChange: (sound: SoundId) => void;
}

/** Built-in and uploaded sounds, with a preview at the volume it will really play at. */
export function SoundPicker({ label, value, volume, onChange }: SoundPickerProps) {
  const custom = useSettings((state) => state.customSounds);
  const playback = useRef<Playback | null>(null);
  const timer = useRef(0);
  const [playing, setPlaying] = useState(false);

  const stop = () => {
    window.clearTimeout(timer.current);
    playback.current?.stop();
    playback.current = null;
    setPlaying(false);
  };

  const preview = (sound: SoundId) => {
    stop();
    void sounds.unlock();
    playback.current = sounds.play(sound, { volume });
    setPlaying(true);
    timer.current = window.setTimeout(stop, PREVIEW_MS);
  };

  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      playback.current?.stop();
    },
    [],
  );

  const missing = !BUILT_IN_SOUNDS.some((s) => s.id === value) && !custom.some((s) => s.id === value);

  return (
    <div className="flex items-center gap-2">
      <Select
        label={label}
        className="flex-1"
        value={missing ? BUILT_IN_SOUNDS[0].id : value}
        onChange={(event) => {
          onChange(event.target.value);
          preview(event.target.value);
        }}
      >
        <optgroup label="Built in">
          {BUILT_IN_SOUNDS.map((sound) => (
            <option key={sound.id} value={sound.id}>
              {sound.name}
            </option>
          ))}
        </optgroup>
        {custom.length > 0 && (
          <optgroup label="Your sounds">
            {custom.map((sound) => (
              <option key={sound.id} value={sound.id}>
                {sound.name}
              </option>
            ))}
          </optgroup>
        )}
      </Select>
      <IconButton
        icon={playing ? Square : Play}
        label={playing ? "Stop preview" : `Preview ${label.toLowerCase()}`}
        variant="glass"
        onClick={() => (playing ? stop() : preview(value))}
      />
    </div>
  );
}
