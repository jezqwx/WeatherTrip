import { createContext } from "react";
import { colors } from "./colors";
import type { Reading } from "../types/local";

export type Mood = keyof typeof moods;
type Observation = Pick<Reading, "code" | "isDay">;

export function weatherVisual(reading?: Observation) {
  const code = reading?.code;
  const night = reading?.isDay === false;
  if (code === 0) return night ? "night" : "clear";
  if (code === 1 || code === 2) return night ? "partlyNight" : "partly";
  if (code === 3) return "cloud";
  if (code === 45 || code === 48) return "fog";
  if (code === undefined) return "ambient";
  if ([51, 53, 55, 56, 57].includes(code)) return "drizzle";
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return "rain";
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "snow";
  if ([95, 96, 99].includes(code)) return "storm";
  return "ambient";
}
export type Visual = ReturnType<typeof weatherVisual>;
export function moodFor(visual: Visual): Mood {
  if (visual === "partly" || visual === "partlyNight") return "cloud";
  return visual === "drizzle" ? "rain" : visual;
}
export function weatherMood(reading?: Observation) {
  return moodFor(weatherVisual(reading));
}
export const MoodContext = createContext<Mood | null>(null);

const sun = {
  primary: colors.primary, glow: "#FFAE55", bright: "#FFAC70", deep: "#A73B09",
  shadow: "#453027", wash: "#FFCE9F",
};
export const moods = {
  ambient: sun, clear: sun,
  cloud: { primary: "#8AA8C6", glow: "#C6D6E5", bright: "#BED8F2", deep: "#395977", shadow: "#34465C", wash: "#CEDBE6" },
  rain: { primary: "#60A9E6", glow: "#99D9F4", bright: "#9AD4FF", deep: "#155D8D", shadow: "#233A68", wash: "#BAD1E7" },
  snow: { primary: "#97D6F2", glow: "#D9F4FF", bright: "#C2EDFF", deep: "#23617A", shadow: "#365E74", wash: "#D1E9FF" },
  storm: { primary: "#AD92DD", glow: "#CFB9F7", bright: "#D4BCFF", deep: "#624185", shadow: "#34274B", wash: "#DAD1EC" },
  night: { primary: "#8698EE", glow: "#A7B6FF", bright: "#BFC8FF", deep: "#384D9C", shadow: "#171D4B", wash: "#C5CEF5" },
  fog: { primary: "#AFB9C0", glow: "#D1D9DB", bright: "#D6E0E3", deep: "#44575E", shadow: "#3B454B", wash: "#D7DCDB" },
} as const;
