import type { Cache, City } from "../types/local";
import { weatherVisual } from "../theme/weatherMood";
import { stale } from "../services/offline";
import type { TFunction } from "i18next";

export function cityDetail(city: City) {
  return [city.admin1, city.country ?? city.countryCode,
    city.latitude.toFixed(3) + ", " + city.longitude.toFixed(3)].filter(Boolean).join(" · ");
}

export function weatherDay(value: Cache, selected?: string) {
  const { current, hourly, daily } = value.data;
  const day = daily.find(d => d.time === selected) ?? daily[0];
  const date = day.time.slice(0, 10);
  const isCurrent = current.time.startsWith(date);
  const reading = isCurrent ? current : day;
  return {
    day, reading, visual: weatherVisual(reading), isCurrent,
    hours: hourly.filter(h => h.time.startsWith(date)),
    chance: isCurrent ? current.precipitationProbability : day.precipitationProbabilityMax,
    amount: isCurrent ? current.precipitation : day.precipitationSum,
    wind: isCurrent ? current.windSpeed : day.windSpeedMax,
  } as const;
}

export function summary(t: TFunction, value: Cache | undefined | null, now: number, live: boolean) {
  if (!value) return t("ui.noWeather");
  const age = Math.floor((now - value.updated) / 60000);
  return [t(live ? "ui.updated" : "ui.cached"), age >= 0 ? t("ui.age", { minutes: age }) : "",
    stale(value.updated, now) ? t("packing.coverage.stale") : ""].filter(Boolean).join(" · ");
}

export function conditionText(t: TFunction, code: number) {
  return t("conditions." + code, { defaultValue: t("ui.unknown") });
}
