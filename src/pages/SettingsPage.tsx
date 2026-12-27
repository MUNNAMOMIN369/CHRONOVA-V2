import { AnalogClock } from "@/components/Clock/AnalogClock";
import { DigitalDial } from "@/components/Clock/DigitalDial";
import { CustomSounds } from "@/components/Settings/CustomSounds";
import { DataSettings } from "@/components/Settings/DataSettings";
import { FacePicker } from "@/components/Settings/FacePicker";
import { NotificationSettings } from "@/components/Settings/NotificationSettings";
import { SettingRow, SettingsGroup, Swatches } from "@/components/Settings/Rows";
import { SoundPicker } from "@/components/Settings/SoundPicker";
import { TimeZoneSelect } from "@/components/Settings/TimeZoneSelect";
import { percent, Segmented, Slider, Stepper, Switch } from "@/components/ui/Controls";
import { InstrumentLayout, PageHeader } from "@/components/ui/Page";
import { ACCENTS, getFace, HAND_FINISHES } from "@/data/appearance";
import { useResolvedTheme } from "@/hooks/useMedia";
import { useNow } from "@/hooks/useNow";
import { useClockAppearance, useTimeZone } from "@/hooks/usePreferences";
import { wakeLockSupported } from "@/hooks/useWakeLock";
import { sounds } from "@/services/audio/engine";
import { useSettings } from "@/store/settings";
import { formatOffset, offsetMinutes, timeZoneName } from "@/utils/time";

function Preview() {
  const timeZone = useTimeZone();
  const appearance = useClockAppearance();
  const display = useSettings((state) => state.display);
  const face = getFace(appearance.face);
  return (
    <div className="flex w-[min(78%,32rem,max(15rem,100dvh-14rem))] flex-col items-center lg:w-[min(100%,32rem,max(17rem,100dvh-14rem))]">
      {display === "digital" ? (
        <DigitalDial timeZone={timeZone} />
      ) : (
        <AnalogClock appearance={appearance} timeZone={timeZone} reactive label={`Preview of the ${face.name} face`} />
      )}
      <p className="mt-6 font-semibold">{display === "digital" ? "Digital" : face.name}</p>
      <p className="mt-0.5 text-sm text-ink-mute">
        {display === "digital" ? "Large figures, seconds round the edge" : face.blurb}
      </p>
    </div>
  );
}

export function SettingsPage() {
  const settings = useSettings();
  const { set } = settings;
  const theme = useResolvedTheme();
  const timeZone = useTimeZone();
  const now = useNow("minute");
  const analog = settings.display !== "digital";
  const orbit = settings.face === "orbit";
  const accentSwatches = ACCENTS.map((accent) => ({
    value: accent.id,
    name: accent.name,
    background: accent[theme].fill,
  }));

  return (
    <>
      <PageHeader title="Settings" />
      <InstrumentLayout instrument={<Preview />}>
        <SettingsGroup title="Appearance">
          <SettingRow label="Theme">
            <Segmented
              label="Theme"
              size="sm"
              options={[
                { value: "dark", label: "Dark" },
                { value: "light", label: "Light" },
                { value: "system", label: "System" },
              ]}
              value={settings.theme}
              onChange={(value) => set("theme", value)}
            />
          </SettingRow>
          <SettingRow label="Accent color" stacked>
            <Swatches label="Accent color" options={accentSwatches} value={settings.accent} onChange={(value) => set("accent", value)} />
          </SettingRow>
        </SettingsGroup>

        <SettingsGroup title="Clock">
          <SettingRow label="Display">
            <Segmented
              label="Display"
              size="sm"
              options={[
                { value: "both", label: "Both" },
                { value: "analog", label: "Analog" },
                { value: "digital", label: "Digital" },
              ]}
              value={settings.display}
              onChange={(value) => set("display", value)}
            />
          </SettingRow>
          {analog && (
            <SettingRow label="Face" stacked>
              <FacePicker />
            </SettingRow>
          )}
          {analog && !orbit && (
            <SettingRow label="Numerals">
              <Segmented
                label="Numerals"
                size="sm"
                options={[
                  { value: "arabic", label: "12 3 6" },
                  { value: "roman", label: "XII III VI" },
                  { value: "none", label: "None" },
                ]}
                value={settings.numerals}
                onChange={(value) => set("numerals", value)}
              />
            </SettingRow>
          )}
          {analog && !orbit && (
            <SettingRow label="Hour and minute hands" stacked>
              <Swatches
                label="Hour and minute hands"
                options={HAND_FINISHES.map((finish) => ({
                  value: finish.id,
                  name: finish.name,
                  background: `linear-gradient(135deg, ${finish.tones[theme][0]} 50%, ${finish.tones[theme][1]} 50%)`,
                }))}
                value={settings.handColor}
                onChange={(value) => set("handColor", value)}
              />
            </SettingRow>
          )}
          {analog && (
            <SettingRow label="Second hand" hint="Match follows the accent color." stacked>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  aria-pressed={settings.secondHandColor === "accent"}
                  onClick={() => set("secondHandColor", "accent")}
                  className={`h-9 rounded-full border px-4 text-sm transition-colors ${
                    settings.secondHandColor === "accent"
                      ? "border-ink font-medium"
                      : "border-line-strong text-ink-soft hover:text-ink"
                  }`}
                >
                  Match
                </button>
                <Swatches
                  label="Second hand color"
                  options={accentSwatches}
                  value={settings.secondHandColor === "accent" ? ("" as never) : settings.secondHandColor}
                  onChange={(value) => set("secondHandColor", value)}
                />
              </div>
            </SettingRow>
          )}
          <SettingRow label="Show seconds">
            <Switch checked={settings.showSeconds} label="Show seconds" onChange={(value) => set("showSeconds", value)} />
          </SettingRow>
          {settings.showSeconds && (
            <SettingRow
              label="Second hand motion"
              hint={
                {
                  sweep: "One continuous glide.",
                  mechanical: "Eight beats a second, like a wound movement.",
                  tick: "One step a second, like quartz.",
                }[settings.secondMotion]
              }
              stacked
            >
              <Segmented
                label="Second hand motion"
                size="sm"
                options={[
                  { value: "sweep", label: "Sweep" },
                  { value: "mechanical", label: "Mechanical" },
                  { value: "tick", label: "Tick" },
                ]}
                value={settings.secondMotion}
                onChange={(value) => set("secondMotion", value)}
              />
            </SettingRow>
          )}
        </SettingsGroup>

        <SettingsGroup title="Time">
          <SettingRow label="Time format">
            <Segmented
              label="Time format"
              size="sm"
              options={[
                { value: "12", label: "12 hour" },
                { value: "24", label: "24 hour" },
              ]}
              value={settings.hourFormat}
              onChange={(value) => set("hourFormat", value)}
            />
          </SettingRow>
          <SettingRow
            label="Time zone"
            hint={`${timeZoneName(now, timeZone)}, ${formatOffset(offsetMinutes(now, timeZone))}. Alarms follow this zone.`}
            stacked
          >
            <TimeZoneSelect />
          </SettingRow>
        </SettingsGroup>

        <SettingsGroup title="Sound">
          <SettingRow label="Ticking" hint="While a clock is on screen.">
            <Switch
              checked={settings.tickSound}
              label="Ticking"
              onChange={(value) => {
                set("tickSound", value);
                if (value) void sounds.unlock();
              }}
            />
          </SettingRow>
          {settings.tickSound && (
            <SettingRow label={`Ticking volume, ${percent(settings.tickVolume)}`} stacked>
              <Slider label="Ticking volume" min={0.05} step={0.05} value={settings.tickVolume} aria-valuetext={percent(settings.tickVolume)} onChange={(value) => set("tickVolume", value)} />
            </SettingRow>
          )}
          <SettingRow label="New alarms" hint={`Volume ${percent(settings.alarmVolume)}. Each alarm can have its own.`} stacked>
            <SoundPicker label="Default alarm sound" value={settings.alarmSound} volume={settings.alarmVolume} onChange={(value) => set("alarmSound", value)} />
            <Slider label="Default alarm volume" className="mt-2" min={0.1} step={0.05} value={settings.alarmVolume} aria-valuetext={percent(settings.alarmVolume)} onChange={(value) => set("alarmVolume", value)} />
          </SettingRow>
          <SettingRow label="Timers and focus" hint={`Volume ${percent(settings.timerVolume)}`} stacked>
            <SoundPicker label="Timer sound" value={settings.timerSound} volume={settings.timerVolume} onChange={(value) => set("timerSound", value)} />
            <Slider label="Timer volume" className="mt-2" min={0.1} step={0.05} value={settings.timerVolume} aria-valuetext={percent(settings.timerVolume)} onChange={(value) => set("timerVolume", value)} />
          </SettingRow>
          <CustomSounds />
        </SettingsGroup>

        <SettingsGroup title="Alarms and notifications">
          <SettingRow label="Default snooze">
            <Stepper label="default snooze minutes" value={settings.snoozeMinutes} min={1} max={60} unit="min" onChange={(value) => set("snoozeMinutes", value)} />
          </SettingRow>
          <NotificationSettings />
        </SettingsGroup>

        <SettingsGroup title="Screen and motion">
          <SettingRow
            label="Keep the screen on"
            hint={wakeLockSupported() ? undefined : "This browser cannot keep the screen on."}
            stacked
          >
            <Segmented
              label="Keep the screen on"
              size="sm"
              options={[
                { value: "off", label: "Never" },
                { value: "fullscreen", label: "In full screen" },
                { value: "always", label: "Always" },
              ]}
              value={settings.keepAwake}
              onChange={(value) => set("keepAwake", value)}
            />
          </SettingRow>
          <SettingRow label="Always-on display" hint="Full screen dims to outlines on black when left alone.">
            <Switch checked={settings.ambientWhenIdle} label="Always-on display" onChange={(value) => set("ambientWhenIdle", value)} />
          </SettingRow>
          <SettingRow label="Motion">
            <Segmented
              label="Motion"
              size="sm"
              options={[
                { value: "system", label: "System" },
                { value: "full", label: "Full" },
                { value: "reduced", label: "Reduced" },
              ]}
              value={settings.motion}
              onChange={(value) => set("motion", value)}
            />
          </SettingRow>
        </SettingsGroup>

        <SettingsGroup title="Data">
          <DataSettings />
        </SettingsGroup>
      </InstrumentLayout>
    </>
  );
}
