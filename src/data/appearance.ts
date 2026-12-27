import type { AccentId, FaceId, HandColorId, NumeralStyle, ResolvedTheme } from "@/types";

/* --------------------------------------------------------------- accents */

export interface AccentShade {
  /** Fills, arcs and hands. At least 3:1 against the page. */
  fill: string;
  /** Accent-coloured text. At least 4.5:1 against the page. */
  text: string;
  /** Text placed on top of `fill`. */
  on: string;
}

export interface Accent {
  id: AccentId;
  name: string;
  dark: AccentShade;
  light: AccentShade;
}

export const ACCENTS: Accent[] = [
  {
    id: "orange",
    name: "Signal orange",
    dark: { fill: "#ff7a1a", text: "#ff8d3f", on: "#1c0c00" },
    light: { fill: "#e4590a", text: "#ad4000", on: "#1c0c00" },
  },
  {
    id: "amber",
    name: "Amber",
    dark: { fill: "#ffb224", text: "#ffbd45", on: "#1d1200" },
    light: { fill: "#b87a00", text: "#7d5200", on: "#140c00" },
  },
  {
    id: "vermilion",
    name: "Vermilion",
    dark: { fill: "#ff5c4d", text: "#ff7d70", on: "#200300" },
    light: { fill: "#d9372b", text: "#ae241a", on: "#ffffff" },
  },
  {
    id: "lume",
    name: "Lume",
    dark: { fill: "#6fe0ae", text: "#7fe6b9", on: "#00190f" },
    light: { fill: "#09784e", text: "#07603d", on: "#ffffff" },
  },
  {
    id: "glacier",
    name: "Glacier",
    dark: { fill: "#6bb9fb", text: "#83c4fc", on: "#001425" },
    light: { fill: "#1473c4", text: "#0d5a9b", on: "#ffffff" },
  },
  {
    id: "platinum",
    name: "Platinum",
    dark: { fill: "#dfe1e6", text: "#e6e8ec", on: "#111215" },
    light: { fill: "#4a4f57", text: "#3a3e45", on: "#ffffff" },
  },
];

export const getAccent = (id: AccentId): Accent =>
  ACCENTS.find((accent) => accent.id === id) ?? ACCENTS[0];

/* ----------------------------------------------------------- hand finish */

export interface HandFinish {
  id: HandColorId;
  name: string;
  /** Two tones: the lit facet and the shaded facet. */
  tones: Record<ResolvedTheme, [lit: string, shade: string]>;
}

export const HAND_FINISHES: HandFinish[] = [
  {
    id: "steel",
    name: "Steel",
    tones: { dark: ["#ffffff", "#c9cbd1"], light: ["#33363b", "#15171a"] },
  },
  {
    id: "gold",
    name: "Gold",
    tones: { dark: ["#f6dfa4", "#cda55a"], light: ["#b98a35", "#8d6520"] },
  },
  {
    id: "rose",
    name: "Rose gold",
    tones: { dark: ["#f7cfc0", "#d1957f"], light: ["#bd7561", "#935342"] },
  },
  {
    id: "blued",
    name: "Blued steel",
    tones: { dark: ["#9fc0ff", "#5f8ae0"], light: ["#2c4fae", "#1a3482"] },
  },
  {
    id: "accent",
    name: "Accent",
    tones: {
      dark: ["var(--accent)", "color-mix(in oklab, var(--accent) 78%, black)"],
      light: ["var(--accent)", "color-mix(in oklab, var(--accent) 80%, black)"],
    },
  },
];

export const getHandFinish = (id: HandColorId): HandFinish =>
  HAND_FINISHES.find((finish) => finish.id === id) ?? HAND_FINISHES[0];

/* ----------------------------------------------------------------- faces */

export type MarkerStyle = "baton" | "dot" | "bar" | "wedge" | "none";
export type HandStyle = "baton" | "sword" | "plongeur" | "station" | "leaf" | "orbit";

export interface FaceSpec {
  id: FaceId;
  name: string;
  blurb: string;
  markers: MarkerStyle;
  hands: HandStyle;
  /** Fifth-of-a-second graduations between the minute ticks. */
  fineTrack: boolean;
  numerals: { radius: number; size: number; weight: number; stretch: number };
  /** Applied when the face is chosen. Can be changed afterwards. */
  defaultNumerals: NumeralStyle;
}

export const FACES: FaceSpec[] = [
  {
    id: "meridian",
    name: "Meridian",
    blurb: "Applied batons and a fine seconds track",
    markers: "baton",
    hands: "baton",
    fineTrack: true,
    numerals: { radius: 312, size: 62, weight: 420, stretch: 118 },
    defaultNumerals: "arabic",
  },
  {
    id: "pilot",
    name: "Pilot",
    blurb: "Large numerals and sword hands",
    markers: "wedge",
    hands: "sword",
    fineTrack: false,
    numerals: { radius: 344, size: 96, weight: 560, stretch: 104 },
    defaultNumerals: "arabic",
  },
  {
    id: "diver",
    name: "Diver",
    blurb: "Lume plots and a broad minute hand",
    markers: "dot",
    hands: "plongeur",
    fineTrack: false,
    numerals: { radius: 296, size: 54, weight: 520, stretch: 112 },
    defaultNumerals: "none",
  },
  {
    id: "station",
    name: "Station",
    blurb: "Bold bars, readable across a hall",
    markers: "bar",
    hands: "station",
    fineTrack: false,
    numerals: { radius: 286, size: 58, weight: 640, stretch: 100 },
    defaultNumerals: "none",
  },
  {
    id: "regent",
    name: "Regent",
    blurb: "Roman numerals and leaf hands",
    markers: "none",
    hands: "leaf",
    fineTrack: false,
    numerals: { radius: 350, size: 68, weight: 300, stretch: 86 },
    defaultNumerals: "roman",
  },
  {
    id: "orbit",
    name: "Orbit",
    blurb: "No hands, three concentric tracks",
    markers: "none",
    hands: "orbit",
    fineTrack: false,
    numerals: { radius: 0, size: 0, weight: 400, stretch: 100 },
    defaultNumerals: "none",
  },
];

export const getFace = (id: FaceId): FaceSpec => FACES.find((face) => face.id === id) ?? FACES[0];

export const ROMAN = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
