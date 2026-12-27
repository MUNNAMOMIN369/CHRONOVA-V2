import type { City } from "@/types";
import { zoneCity } from "@/utils/time";

type Row = [name: string, country: string, timeZone: string, code: string];

const ROWS: Row[] = [
  // North America
  ["New York", "United States", "America/New_York", "NYC"],
  ["Los Angeles", "United States", "America/Los_Angeles", "LAX"],
  ["Chicago", "United States", "America/Chicago", "CHI"],
  ["San Francisco", "United States", "America/Los_Angeles", "SFO"],
  ["Seattle", "United States", "America/Los_Angeles", "SEA"],
  ["Las Vegas", "United States", "America/Los_Angeles", "LAS"],
  ["Boston", "United States", "America/New_York", "BOS"],
  ["Washington, D.C.", "United States", "America/New_York", "WAS"],
  ["Miami", "United States", "America/New_York", "MIA"],
  ["Atlanta", "United States", "America/New_York", "ATL"],
  ["Detroit", "United States", "America/Detroit", "DTT"],
  ["Houston", "United States", "America/Chicago", "HOU"],
  ["Dallas", "United States", "America/Chicago", "DFW"],
  ["Austin", "United States", "America/Chicago", "AUS"],
  ["Denver", "United States", "America/Denver", "DEN"],
  ["Phoenix", "United States", "America/Phoenix", "PHX"],
  ["Anchorage", "United States", "America/Anchorage", "ANC"],
  ["Honolulu", "United States", "Pacific/Honolulu", "HNL"],
  ["Toronto", "Canada", "America/Toronto", "YTO"],
  ["Montréal", "Canada", "America/Toronto", "YUL"],
  ["Ottawa", "Canada", "America/Toronto", "YOW"],
  ["Vancouver", "Canada", "America/Vancouver", "YVR"],
  ["Calgary", "Canada", "America/Edmonton", "YYC"],
  ["Winnipeg", "Canada", "America/Winnipeg", "YWG"],
  ["Halifax", "Canada", "America/Halifax", "YHZ"],
  ["St. John's", "Canada", "America/St_Johns", "YYT"],
  ["Mexico City", "Mexico", "America/Mexico_City", "MEX"],
  ["Guatemala City", "Guatemala", "America/Guatemala", "GUA"],
  ["San José", "Costa Rica", "America/Costa_Rica", "SJO"],
  ["Panama City", "Panama", "America/Panama", "PTY"],
  ["Havana", "Cuba", "America/Havana", "HAV"],
  ["Kingston", "Jamaica", "America/Jamaica", "KIN"],
  ["San Juan", "Puerto Rico", "America/Puerto_Rico", "SJU"],
  // South America
  ["São Paulo", "Brazil", "America/Sao_Paulo", "SAO"],
  ["Rio de Janeiro", "Brazil", "America/Sao_Paulo", "RIO"],
  ["Buenos Aires", "Argentina", "America/Argentina/Buenos_Aires", "BUE"],
  ["Santiago", "Chile", "America/Santiago", "SCL"],
  ["Lima", "Peru", "America/Lima", "LIM"],
  ["Bogotá", "Colombia", "America/Bogota", "BOG"],
  ["Quito", "Ecuador", "America/Guayaquil", "UIO"],
  ["Caracas", "Venezuela", "America/Caracas", "CCS"],
  ["La Paz", "Bolivia", "America/La_Paz", "LPB"],
  ["Asunción", "Paraguay", "America/Asuncion", "ASU"],
  ["Montevideo", "Uruguay", "America/Montevideo", "MVD"],
  // Europe
  ["London", "United Kingdom", "Europe/London", "LON"],
  ["Edinburgh", "United Kingdom", "Europe/London", "EDI"],
  ["Manchester", "United Kingdom", "Europe/London", "MAN"],
  ["Dublin", "Ireland", "Europe/Dublin", "DUB"],
  ["Lisbon", "Portugal", "Europe/Lisbon", "LIS"],
  ["Ponta Delgada", "Azores, Portugal", "Atlantic/Azores", "PDL"],
  ["Reykjavík", "Iceland", "Atlantic/Reykjavik", "REK"],
  ["Paris", "France", "Europe/Paris", "PAR"],
  ["Madrid", "Spain", "Europe/Madrid", "MAD"],
  ["Barcelona", "Spain", "Europe/Madrid", "BCN"],
  ["Berlin", "Germany", "Europe/Berlin", "BER"],
  ["Munich", "Germany", "Europe/Berlin", "MUC"],
  ["Frankfurt", "Germany", "Europe/Berlin", "FRA"],
  ["Rome", "Italy", "Europe/Rome", "ROM"],
  ["Milan", "Italy", "Europe/Rome", "MIL"],
  ["Amsterdam", "Netherlands", "Europe/Amsterdam", "AMS"],
  ["Brussels", "Belgium", "Europe/Brussels", "BRU"],
  ["Luxembourg", "Luxembourg", "Europe/Luxembourg", "LUX"],
  ["Zürich", "Switzerland", "Europe/Zurich", "ZRH"],
  ["Geneva", "Switzerland", "Europe/Zurich", "GVA"],
  ["Vienna", "Austria", "Europe/Vienna", "VIE"],
  ["Prague", "Czechia", "Europe/Prague", "PRG"],
  ["Budapest", "Hungary", "Europe/Budapest", "BUD"],
  ["Warsaw", "Poland", "Europe/Warsaw", "WAW"],
  ["Copenhagen", "Denmark", "Europe/Copenhagen", "CPH"],
  ["Stockholm", "Sweden", "Europe/Stockholm", "STO"],
  ["Oslo", "Norway", "Europe/Oslo", "OSL"],
  ["Helsinki", "Finland", "Europe/Helsinki", "HEL"],
  ["Tallinn", "Estonia", "Europe/Tallinn", "TLL"],
  ["Riga", "Latvia", "Europe/Riga", "RIX"],
  ["Vilnius", "Lithuania", "Europe/Vilnius", "VNO"],
  ["Athens", "Greece", "Europe/Athens", "ATH"],
  ["Bucharest", "Romania", "Europe/Bucharest", "BUH"],
  ["Sofia", "Bulgaria", "Europe/Sofia", "SOF"],
  ["Belgrade", "Serbia", "Europe/Belgrade", "BEG"],
  ["Zagreb", "Croatia", "Europe/Zagreb", "ZAG"],
  ["Kyiv", "Ukraine", "Europe/Kiev", "IEV"],
  ["Istanbul", "Türkiye", "Europe/Istanbul", "IST"],
  ["Moscow", "Russia", "Europe/Moscow", "MOW"],
  ["St Petersburg", "Russia", "Europe/Moscow", "LED"],
  // Africa
  ["Cairo", "Egypt", "Africa/Cairo", "CAI"],
  ["Lagos", "Nigeria", "Africa/Lagos", "LOS"],
  ["Accra", "Ghana", "Africa/Accra", "ACC"],
  ["Dakar", "Senegal", "Africa/Dakar", "DKR"],
  ["Casablanca", "Morocco", "Africa/Casablanca", "CAS"],
  ["Algiers", "Algeria", "Africa/Algiers", "ALG"],
  ["Tunis", "Tunisia", "Africa/Tunis", "TUN"],
  ["Nairobi", "Kenya", "Africa/Nairobi", "NBO"],
  ["Addis Ababa", "Ethiopia", "Africa/Addis_Ababa", "ADD"],
  ["Kigali", "Rwanda", "Africa/Kigali", "KGL"],
  ["Johannesburg", "South Africa", "Africa/Johannesburg", "JNB"],
  ["Cape Town", "South Africa", "Africa/Johannesburg", "CPT"],
  // Middle East and Central Asia
  ["Dubai", "United Arab Emirates", "Asia/Dubai", "DXB"],
  ["Abu Dhabi", "United Arab Emirates", "Asia/Dubai", "AUH"],
  ["Doha", "Qatar", "Asia/Qatar", "DOH"],
  ["Riyadh", "Saudi Arabia", "Asia/Riyadh", "RUH"],
  ["Kuwait City", "Kuwait", "Asia/Kuwait", "KWI"],
  ["Manama", "Bahrain", "Asia/Bahrain", "BAH"],
  ["Muscat", "Oman", "Asia/Muscat", "MCT"],
  ["Tel Aviv", "Israel", "Asia/Jerusalem", "TLV"],
  ["Beirut", "Lebanon", "Asia/Beirut", "BEY"],
  ["Amman", "Jordan", "Asia/Amman", "AMM"],
  ["Baghdad", "Iraq", "Asia/Baghdad", "BGW"],
  ["Tehran", "Iran", "Asia/Tehran", "THR"],
  ["Baku", "Azerbaijan", "Asia/Baku", "BAK"],
  ["Tbilisi", "Georgia", "Asia/Tbilisi", "TBS"],
  ["Yerevan", "Armenia", "Asia/Yerevan", "EVN"],
  ["Kabul", "Afghanistan", "Asia/Kabul", "KBL"],
  ["Tashkent", "Uzbekistan", "Asia/Tashkent", "TAS"],
  ["Almaty", "Kazakhstan", "Asia/Almaty", "ALA"],
  // South Asia
  ["Mumbai", "India", "Asia/Kolkata", "BOM"],
  ["Bengaluru", "India", "Asia/Kolkata", "BLR"],
  ["New Delhi", "India", "Asia/Kolkata", "DEL"],
  ["Chennai", "India", "Asia/Kolkata", "MAA"],
  ["Hyderabad", "India", "Asia/Kolkata", "HYD"],
  ["Kolkata", "India", "Asia/Kolkata", "CCU"],
  ["Pune", "India", "Asia/Kolkata", "PNQ"],
  ["Ahmedabad", "India", "Asia/Kolkata", "AMD"],
  ["Colombo", "Sri Lanka", "Asia/Colombo", "CMB"],
  ["Karachi", "Pakistan", "Asia/Karachi", "KHI"],
  ["Lahore", "Pakistan", "Asia/Karachi", "LHE"],
  ["Islamabad", "Pakistan", "Asia/Karachi", "ISB"],
  ["Kathmandu", "Nepal", "Asia/Kathmandu", "KTM"],
  ["Dhaka", "Bangladesh", "Asia/Dhaka", "DAC"],
  // East and Southeast Asia
  ["Yangon", "Myanmar", "Asia/Yangon", "RGN"],
  ["Bangkok", "Thailand", "Asia/Bangkok", "BKK"],
  ["Hanoi", "Vietnam", "Asia/Ho_Chi_Minh", "HAN"],
  ["Ho Chi Minh City", "Vietnam", "Asia/Ho_Chi_Minh", "SGN"],
  ["Phnom Penh", "Cambodia", "Asia/Phnom_Penh", "PNH"],
  ["Kuala Lumpur", "Malaysia", "Asia/Kuala_Lumpur", "KUL"],
  ["Singapore", "Singapore", "Asia/Singapore", "SIN"],
  ["Jakarta", "Indonesia", "Asia/Jakarta", "JKT"],
  ["Bali", "Indonesia", "Asia/Makassar", "DPS"],
  ["Manila", "Philippines", "Asia/Manila", "MNL"],
  ["Hong Kong", "Hong Kong", "Asia/Hong_Kong", "HKG"],
  ["Shanghai", "China", "Asia/Shanghai", "SHA"],
  ["Beijing", "China", "Asia/Shanghai", "BJS"],
  ["Shenzhen", "China", "Asia/Shanghai", "SZX"],
  ["Taipei", "Taiwan", "Asia/Taipei", "TPE"],
  ["Seoul", "South Korea", "Asia/Seoul", "SEL"],
  ["Tokyo", "Japan", "Asia/Tokyo", "TYO"],
  ["Osaka", "Japan", "Asia/Tokyo", "OSA"],
  ["Ulaanbaatar", "Mongolia", "Asia/Ulaanbaatar", "ULN"],
  ["Vladivostok", "Russia", "Asia/Vladivostok", "VVO"],
  // Oceania
  ["Sydney", "Australia", "Australia/Sydney", "SYD"],
  ["Melbourne", "Australia", "Australia/Melbourne", "MEL"],
  ["Canberra", "Australia", "Australia/Sydney", "CBR"],
  ["Brisbane", "Australia", "Australia/Brisbane", "BNE"],
  ["Adelaide", "Australia", "Australia/Adelaide", "ADL"],
  ["Darwin", "Australia", "Australia/Darwin", "DRW"],
  ["Perth", "Australia", "Australia/Perth", "PER"],
  ["Hobart", "Australia", "Australia/Hobart", "HBA"],
  ["Auckland", "New Zealand", "Pacific/Auckland", "AKL"],
  ["Wellington", "New Zealand", "Pacific/Auckland", "WLG"],
  ["Suva", "Fiji", "Pacific/Fiji", "SUV"],
  ["Port Moresby", "Papua New Guinea", "Pacific/Port_Moresby", "POM"],
  ["Nouméa", "New Caledonia", "Pacific/Noumea", "NOU"],
  ["Apia", "Samoa", "Pacific/Apia", "APW"],
  ["Papeete", "French Polynesia", "Pacific/Tahiti", "PPT"],
];

export const fold = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

export const CITIES: City[] = ROWS.map(([name, country, timeZone, code]) => ({
  id: fold(name).replace(/ /g, "-"),
  name,
  country,
  timeZone,
  code,
}));

const byId = new Map(CITIES.map((city) => [city.id, city]));

const pick = (...ids: string[]) =>
  ids.map((id) => byId.get(id)).filter((city): city is City => city !== undefined);

export const POPULAR_CITIES = pick(
  "new-york",
  "london",
  "dubai",
  "mumbai",
  "bengaluru",
  "singapore",
  "tokyo",
  "sydney",
  "paris",
  "toronto",
);

export const DEFAULT_CITIES = pick("new-york", "london", "dubai", "mumbai", "singapore", "tokyo");

/** The browser's own name for a zone, so "Asia/Kolkata" and "Asia/Calcutta" compare equal. */
const canonical = (timeZone: string) =>
  new Intl.DateTimeFormat("en-US", { timeZone }).resolvedOptions().timeZone;

/** Every other IANA zone the browser knows, so places missing from the list are still reachable. */
function zoneCities(): City[] {
  if (typeof Intl.supportedValuesOf !== "function") return [];
  const known = new Set(CITIES.map((city) => canonical(city.timeZone)));
  return Intl.supportedValuesOf("timeZone")
    .filter((zone) => zone.includes("/") && !known.has(canonical(zone)))
    .map((zone) => {
      const [name, area = zone.split("/")[0]] = zoneCity(zone).split(", ");
      return {
        id: `zone-${zone}`,
        name,
        country: area,
        timeZone: zone,
        code: name.replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase(),
      };
    });
}

interface IndexedCity {
  city: City;
  name: string;
  code: string;
  rest: string;
}

let index: IndexedCity[] | null = null;

function getIndex(): IndexedCity[] {
  index ??= [...CITIES, ...zoneCities()].map((city) => ({
    city,
    name: fold(city.name),
    code: city.code.toLowerCase(),
    rest: `${fold(city.country)} ${fold(city.timeZone)}`,
  }));
  return index;
}

/** Ranked search over name, code, country and zone. Accents and case are ignored. */
export function searchCities(query: string, limit = 24): City[] {
  const q = fold(query);
  if (!q) return POPULAR_CITIES;
  const scored: { city: City; score: number }[] = [];
  for (const entry of getIndex()) {
    let score = -1;
    if (entry.name === q) score = 0;
    else if (entry.name.startsWith(q)) score = 1;
    else if (entry.code === q) score = 2;
    else if (entry.name.includes(` ${q}`)) score = 3;
    else if (entry.name.includes(q)) score = 4;
    else if (entry.rest.startsWith(q) || entry.rest.includes(` ${q}`)) score = 5;
    if (score >= 0) scored.push({ city: entry.city, score });
  }
  return scored
    .sort((a, b) => a.score - b.score)
    .slice(0, limit)
    .map(({ city }) => city);
}
