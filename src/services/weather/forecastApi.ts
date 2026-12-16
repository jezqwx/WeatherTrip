import { city, type City, type Forecast } from "../../types/local";
import { currentUnits, hourlyUnits, dailyUnits } from "../../types/openMeteo";
import type { Loader } from "../offline";
import { ForecastError, requestJson } from "./http";
import { parseForecast } from "./validators";
import { mapForecast } from "./forecastMapper";

export function forecastUrl(place: City) {
  if (!city(place)) throw new ForecastError("invalid", "Invalid city");
  const query = new URLSearchParams({
    latitude: String(place.latitude),
    longitude: String(place.longitude),
    timezone: "auto",
    forecast_days: "7",
    temperature_unit: "celsius",
    wind_speed_unit: "ms",
    precipitation_unit: "mm",
    current: Object.keys(currentUnits).join(","),
    hourly: Object.keys(hourlyUnits).join(","),
    daily: Object.keys(dailyUnits).join(","),
  });
  return "https://api.open-meteo.com/v1/forecast?" + query.toString();
}

export const fetchForecast = (async (place: City, signal?: AbortSignal): Promise<Forecast> => {
  const json = await requestJson(forecastUrl(place), signal);
  return mapForecast(parseForecast(json));
}) satisfies Loader;
