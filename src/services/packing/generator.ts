import {
  recommendationId, type Item, type RecommendationReasonParams, type Trip,
} from "../../types/local";
import type { Report } from "../offline";
import { labels, type ItemKey } from "./catalog";
import { analyzeTrip, type TripAnalysis } from "./weatherAnalysis";

export const thresholds = {
  cold: 0, cool: 15, warm: 22, hot: 30, dailyRange: 12,
  rainChance: 50, precipitationMm: 1, windMs: 10, daysPerShirt: 2,
} as const;

const snowCodes = new Set([71, 73, 75, 77, 85, 86]);
const rainCodes = new Set([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99]);

function suggestions({ tripType, durationDays, days }: TripAnalysis) {
  const items = new Map<ItemKey, Item>();
  function add(key: ItemKey, ruleId: string, params: RecommendationReasonParams = {}, quantity = 1) {
    // Identity belongs to the packing position, even when its explanation changes.
    items.set(key, {
      id: recommendationId("packing", key), name: labels[key], quantity,
      source: "recommended", packed: false,
      recommendation: {
        itemKey: key, ruleId, quantityEdited: false, nameKey: "packing.items." + key,
        reasonKey: "packing.reasons." + ruleId, reasonParams: params,
      },
    });
  }
  for (const key of ["documents", "charger", "hygiene", "personal"] as const) add(key, "basic");
  add("socks", "daily", { durationDays }, durationDays);
  add("underwear", "daily", { durationDays }, durationDays);
  add("shirts", "reuse", { durationDays }, Math.ceil(durationDays / thresholds.daysPerShirt));

  switch (tripType) {
    case "city":
      add("walkingShoes", "city", { tripType });
      break;
    case "beach":
      add("swimwear", "beach", { tripType });
      add("sunscreen", "beach", { tripType });
      break;
    case "business":
      add("businessWear", "business", { tripType });
      break;
    case "hiking":
      add("hikingBoots", "hiking", { tripType });
      add("backpack", "hiking", { tripType });
      break;
    case "other":
      break;
  }

  if (!days.length) return [...items.values()];
  const low = (d: typeof days[number]) => Math.min(d.min, d.feelsLikeMin ?? d.min);
  const high = (d: typeof days[number]) => Math.max(d.max, d.feelsLikeMax ?? d.max);
  const coldest = days.reduce((a, b) => low(a) <= low(b) ? a : b);
  const hottest = days.reduce((a, b) => high(a) >= high(b) ? a : b);
  const minTemperature = low(coldest);
  const maxTemperature = high(hottest);
  const coldReason = { date: coldest.time, minTemperature };
  const heatReason = { date: hottest.time, maxTemperature };
  const coldSuffix = minTemperature < coldest.min ? "FeelsLike" : "";
  const heatSuffix = maxTemperature > hottest.max ? "FeelsLike" : "";
  if (minTemperature <= thresholds.cold) {
    for (const key of ["coat", "hat", "gloves"] as const) add(key, "cold" + coldSuffix, coldReason);
  } else if (minTemperature < thresholds.cool) {
    add("sweater", "cool" + coldSuffix, coldReason);
  }
  if (maxTemperature >= thresholds.hot) {
    for (const key of ["lightWear", "sunHat", "sunscreen"] as const) add(key, "heat" + heatSuffix, heatReason);
  } else if (maxTemperature >= thresholds.warm) {
    add("lightWear", "warm" + heatSuffix, heatReason);
  }

  const swing = days.find((d) => d.max - d.min >= thresholds.dailyRange);
  if (swing && !items.has("sweater")) {
    add("sweater", "layers", { date: swing.time, minTemperature: swing.min, maxTemperature: swing.max });
  }
  const snow = days.find((d) => snowCodes.has(d.code));
  if (snow) add("snowBoots", "snow", { date: snow.time, minTemperature: snow.min });
  const wind = days.reduce((a, b) => (a.windSpeedMax ?? -1) >= (b.windSpeedMax ?? -1) ? a : b);
  if (wind.windSpeedMax !== undefined && wind.windSpeedMax >= thresholds.windMs) {
    add("windbreaker", "wind", { date: wind.time, windSpeedMax: wind.windSpeedMax });
  }
  // Daily precipitation includes snow. Avoid treating a snow-only day as rain.
  const wetDays = days.filter((d) => !snowCodes.has(d.code));
  const rain = wetDays.find((d) => rainCodes.has(d.code))
    ?? wetDays.find((d) => d.precipitationProbabilityMax !== undefined &&
      d.precipitationProbabilityMax >= thresholds.rainChance)
    ?? wetDays.find((d) => d.precipitationSum !== undefined &&
      d.precipitationSum >= thresholds.precipitationMm);
  if (rain) {
    const rule = rainCodes.has(rain.code) ? "rainCode"
      : rain.precipitationProbabilityMax !== undefined &&
        rain.precipitationProbabilityMax >= thresholds.rainChance ? "rainChance" : "rainAmount";
    add("raincoat", rule, {
      date: rain.time, precipitationProbability: rain.precipitationProbabilityMax,
      precipitationSum: rain.precipitationSum,
    });
  }
  return [...items.values()];
}

export function generatePacking(trip: Trip, report: Report, now: number) {
  const analysis = analyzeTrip(trip, report, now);
  return { analysis, suggestions: suggestions(analysis) };
}
