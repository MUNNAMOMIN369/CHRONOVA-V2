import { Select } from "@/components/ui/Controls";
import { useSettings } from "@/store/settings";
import { systemTimeZone, zoneCity } from "@/utils/time";

/** Region to zones, by city name. Built once, on first use. */
let regions: [string, string[]][] | null = null;

function getRegions(): [string, string[]][] {
  if (regions) return regions;
  const zones = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
  const map = new Map<string, string[]>();
  for (const zone of zones) {
    const region = zone.includes("/") ? zone.slice(0, zone.indexOf("/")) : "Other";
    map.set(region, [...(map.get(region) ?? []), zone]);
  }
  if (!zones.includes("UTC")) map.set("Other", [...(map.get("Other") ?? []), "UTC"]);
  regions = [...map].map(([region, list]) => [
    region,
    list.sort((a, b) => zoneCity(a).localeCompare(zoneCity(b))),
  ]);
  return regions;
}

export function TimeZoneSelect() {
  const value = useSettings((state) => state.timeZone);
  const set = useSettings((state) => state.set);
  const known = value === "auto" || getRegions().some(([, zones]) => zones.includes(value));
  return (
    <Select label="Time zone" value={value} onChange={(event) => set("timeZone", event.target.value)}>
      <option value="auto">Automatic ({zoneCity(systemTimeZone())})</option>
      {!known && <option value={value}>{zoneCity(value)}</option>}
      {getRegions().map(([region, zones]) => (
        <optgroup key={region} label={region}>
          {zones.map((zone) => (
            <option key={zone} value={zone}>
              {zoneCity(zone)}
            </option>
          ))}
        </optgroup>
      ))}
    </Select>
  );
}
