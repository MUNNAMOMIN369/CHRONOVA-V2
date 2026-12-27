import { Bookmark, Play, X } from "lucide-react";
import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { ControlButton } from "@/components/ui/ControlButton";
import { TextInput } from "@/components/ui/Controls";
import { TimeInput } from "@/components/ui/TimeInput";
import { useDialDrag } from "@/hooks/useDialDrag";
import { DEFAULT_PRESETS, MAX_TIMER_MS, useTimers } from "@/store/timers";
import { useUi } from "@/store/ui";
import type { TimerPreset } from "@/types";
import { cn } from "@/utils/cn";
import { humanDuration, splitDuration } from "@/utils/format";
import { arcPath, clamp, ticksPath } from "@/utils/geometry";
import { HOUR, MINUTE, SECOND } from "@/utils/time";
import { TIMER_RING, TimeGroups } from "./TimerDial";

const FIVES = Array.from({ length: 12 }, (_, i) => (i + 1) * 5);

/** Set a new timer by turning the ring, typing the time or picking a preset. */
export function TimerComposer() {
  const [durationMs, setDurationMs] = useState(5 * MINUTE);
  const [label, setLabel] = useState("");
  const dial = useRef<HTMLDivElement>(null);
  const customPresets = useTimers((state) => state.customPresets);
  const { create, addPreset, removePreset } = useTimers.getState();
  const toast = useUi((state) => state.toast);

  const { hours, minutes, seconds } = splitDuration(durationMs);
  const set = (h: number, m: number, s: number) =>
    setDurationMs(clamp(h * HOUR + m * MINUTE + s * SECOND, 0, MAX_TIMER_MS));

  const start = () => {
    if (durationMs < SECOND) return;
    create({ label, durationMs });
    setLabel("");
  };

  /* One turn is an hour, like winding a kitchen timer round more than once. */
  const turnTo = (total: number, event?: PointerEvent) => {
    const next = clamp(Math.round(total / 6), 0, 99 * 60 + 59) * MINUTE;
    if (next === durationMs) return;
    setDurationMs(next);
    if (event?.pointerType === "touch") navigator.vibrate?.(3);
  };
  const angle = (durationMs / HOUR) * 360;
  const grip = useDialDrag(dial, { begin: () => angle, turn: turnTo });
  const ring = useDialDrag(dial, {
    begin: (pressed) => {
      const total = hours * 360 + (Math.round(pressed / 6) * 6 || 360);
      turnTo(total);
      return total;
    },
    turn: turnTo,
  });

  const onKeyDown = (event: KeyboardEvent) => {
    const steps: Record<string, number> = {
      ArrowUp: 1,
      ArrowRight: 1,
      ArrowDown: -1,
      ArrowLeft: -1,
      PageUp: 5,
      PageDown: -5,
    };
    if (event.key in steps) {
      event.preventDefault();
      setDurationMs(clamp(durationMs + steps[event.key] * MINUTE, 0, MAX_TIMER_MS));
    }
  };

  const presets = [...DEFAULT_PRESETS, ...customPresets];
  const isPreset = presets.some((preset) => preset.durationMs === durationMs);

  const savePreset = () => {
    addPreset({ label, durationMs });
    toast({ tone: "success", message: `Saved ${label.trim() || humanDuration(durationMs)} as a preset` });
  };

  return (
    <>
      <div ref={dial} className="dial">
        <div className="dial-bezel" />
        <div className="dial-plate" />
        <svg viewBox="0 0 1000 1000" className="dial-print">
          <g aria-hidden="true">
            <path d={ticksPath(500, 500, 358, 368, 60, (i) => i % 5 === 0)} stroke="var(--dial-ink-soft)" strokeWidth={2.4} opacity={0.7} />
            {FIVES.map((value) => (
              <text
                key={value}
                x={500 + 348 * Math.sin((value * Math.PI) / 30)}
                y={500 - 348 * Math.cos((value * Math.PI) / 30)}
                dy="0.345em"
                textAnchor="middle"
                fill={value * MINUTE <= durationMs % HOUR || durationMs >= HOUR ? "var(--dial-ink)" : "var(--dial-ink-soft)"}
                style={{ fontSize: 28, fontWeight: 520 }}
              >
                {value}
              </text>
            ))}
            <circle cx={500} cy={500} r={TIMER_RING} fill="none" stroke="var(--track)" strokeWidth={30} />
            {durationMs >= HOUR && (
              <circle cx={500} cy={500} r={TIMER_RING} fill="none" stroke="var(--accent)" strokeWidth={30} opacity={0.38} />
            )}
            <path
              d={arcPath(500, 500, TIMER_RING, 0, angle % 360 || (durationMs > 0 ? 360 : 0))}
              fill="none"
              stroke="var(--accent)"
              strokeWidth={30}
              strokeLinecap="round"
            />
          </g>
          <circle
            cx={500}
            cy={500}
            r={TIMER_RING}
            fill="none"
            stroke="transparent"
            strokeWidth={70}
            className="bezel-hit"
            {...ring}
          />
          <g transform={`rotate(${angle} 500 500)`}>
            <circle cx={500} cy={500 - TIMER_RING} r={25} fill="#ffffff" stroke="var(--accent-on)" strokeWidth={6} />
            <circle
              data-testid="timer-grip"
              cx={500}
              cy={500 - TIMER_RING}
              r={66}
              fill="transparent"
              className="bezel-grip"
              {...grip}
            />
          </g>
        </svg>

        <div className="pointer-events-none inset-0 flex flex-col items-center justify-center text-(--dial-ink) [&_input]:pointer-events-auto">
          <TimeGroups>
            <TimeInput label="Hours" value={hours} min={0} max={99} onEnter={start} className="w-[1.44em] py-0" onChange={(h) => set(h, minutes, seconds)} />
            <TimeInput label="Minutes" value={minutes} min={0} max={59} onEnter={start} className="w-[1.44em] py-0" onChange={(m) => set(hours, m, seconds)} />
            <TimeInput label="Seconds" value={seconds} min={0} max={59} onEnter={start} className="w-[1.44em] py-0" onChange={(s) => set(hours, minutes, s)} />
          </TimeGroups>
        </div>
        <div className="dial-crystal" />
        <div
          role="slider"
          tabIndex={0}
          aria-label="Timer length in minutes"
          aria-valuemin={0}
          aria-valuemax={99 * 60 + 59}
          aria-valuenow={Math.round(durationMs / MINUTE)}
          aria-valuetext={humanDuration(durationMs)}
          onKeyDown={onKeyDown}
          className="pointer-events-none inset-0 rounded-full"
        />
      </div>

      <div className="mt-6 flex w-full max-w-md flex-col items-center">
        <ControlButton
          icon={Play}
          tone="start"
          label="Start"
          hint="Space"
          disabled={durationMs < SECOND}
          onClick={start}
        />

        <div className="mt-6 flex w-full gap-2">
          <TextInput
            aria-label="Timer name"
            placeholder="Name this timer (optional)"
            value={label}
            maxLength={40}
            autoComplete="off"
            onChange={(event) => setLabel(event.target.value)}
            onKeyDown={(event) => event.key === "Enter" && start()}
          />
          <button
            type="button"
            onClick={savePreset}
            disabled={durationMs < SECOND || (isPreset && label.trim() === "")}
            className="inline-flex h-11 shrink-0 items-center gap-2 rounded-control border border-line bg-glass-strong px-4 text-sm font-medium text-ink-soft transition-colors hover:border-line-strong hover:text-ink disabled:pointer-events-none disabled:opacity-40"
          >
            <Bookmark aria-hidden className="size-4" />
            Save preset
          </button>
        </div>

        <div className="mt-4 grid w-full grid-cols-4 gap-2" role="group" aria-label="Presets">
          {DEFAULT_PRESETS.map((preset) => (
            <PresetButton
              key={preset.id}
              preset={preset}
              selected={preset.durationMs === durationMs}
              onSelect={() => setDurationMs(preset.durationMs)}
            />
          ))}
        </div>
        {customPresets.length > 0 && (
          <div className="mt-2 grid w-full grid-cols-2 gap-2" role="group" aria-label="Your presets">
            {customPresets.map((preset) => (
              <PresetButton
                key={preset.id}
                preset={preset}
                selected={preset.durationMs === durationMs && preset.label === label}
                onSelect={() => {
                  setDurationMs(preset.durationMs);
                  setLabel(preset.label);
                }}
                onRemove={() => removePreset(preset.id)}
              />
            ))}
          </div>
        )}
      </div>
    </>
  );
}

interface PresetButtonProps {
  preset: TimerPreset;
  selected: boolean;
  onSelect: () => void;
  onRemove?: () => void;
}

function PresetButton({ preset, selected, onSelect, onRemove }: PresetButtonProps) {
  const length = humanDuration(preset.durationMs);
  const name = preset.label || length;
  return (
    <div className="relative min-w-0">
      <button
        type="button"
        aria-pressed={selected}
        onClick={onSelect}
        className={cn(
          "h-11 w-full truncate rounded-control border text-sm font-medium transition-colors",
          onRemove ? "pr-10 pl-4 text-left" : "px-2",
          selected
            ? "border-accent text-accent-text"
            : "border-line bg-glass text-ink-soft hover:border-line-strong hover:text-ink",
        )}
      >
        {name}
        {onRemove && preset.label && <span className="ml-2 font-normal text-ink-mute">{length}</span>}
      </button>
      {onRemove && (
        <button
          type="button"
          aria-label={`Remove preset ${name}`}
          onClick={onRemove}
          className="absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 place-items-center rounded-full text-ink-mute hover:bg-glass-strong hover:text-ink"
        >
          <X aria-hidden className="size-4" />
        </button>
      )}
    </div>
  );
}
