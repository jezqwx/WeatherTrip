import { city, type City } from "../../types/local";
import type { Search } from "../workspace";
import { RequestError, requestJson } from "./http";

export type SearchLanguage = "ru" | "en" | "kk";

export function canSearch(query: string) {
  return Array.from(query.trim()).length >= 2;
}

function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function invalid(): never {
  throw new RequestError("invalid", "Invalid geocoding response");
}

function parseCity(row: unknown): City | undefined {
  if (!object(row)) return invalid();
  if (row.feature_code != null) {
    if (typeof row.feature_code !== "string" || !row.feature_code.trim()) return invalid();
    // GeoNames PPL* denotes populated places. Exclude mountains and other landmarks.
    if (!row.feature_code.startsWith("PPL")) return undefined;
  }
  const { name, latitude, longitude, country, country_code, admin1, timezone, id } = row;
  const place = {
    name, latitude, longitude,
    ...(country != null && { country }),
    ...(country_code != null && { countryCode: country_code }),
    ...(admin1 != null && { admin1 }),
    ...(timezone != null && { timezone }),
    ...(id != null && { geocodingId: id }),
  };
  // city checks the required fields and every optional field before narrowing.
  if (!city(place)) return invalid();
  return place as City;
}

export const searchCities = (async (
  query: string,
  language: SearchLanguage = "ru",
  signal?: AbortSignal,
): Promise<City[]> => {
  if (!canSearch(query)) return [];
  const params = new URLSearchParams({
    name: query.trim(), count: "10", language, format: "json",
  });
  const data = await requestJson(
    "https://geocoding-api.open-meteo.com/v1/search?" + params.toString(),
    signal,
  );
  if (!object(data) || data.error) return invalid();
  // With no matches Open-Meteo can return just generationtime_ms.
  if (data.results === undefined && typeof data.generationtime_ms === "number" &&
      Number.isFinite(data.generationtime_ms) && data.generationtime_ms >= 0) return [];
  if (!Array.isArray(data.results)) return invalid();
  return data.results.map(parseCity).filter((place): place is City => place !== undefined);
}) satisfies Search;
