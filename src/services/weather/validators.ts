import { dateOnly } from "../../types/local";
import {
  currentUnits, dailyUnits, hourlyUnits,
  type MeteoForecast, type MeteoObservation, type MeteoDay,
} from "../../types/openMeteo";
import { ForecastError } from "./http";

type Row = Record<string, unknown>;

function check(valid: unknown, field: string): asserts valid {
  if (!valid) throw new ForecastError("invalid", "Invalid forecast: " + field);
}

function object(value: unknown): value is Row {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function rows(root: Row, section: "current" | "hourly" | "daily"): Row[] {
  const data = root[section];
  const units = root[section + "_units"];
  check(object(data) && object(units) && units.time === "iso8601", section);
  const single = section === "current";
  const times: unknown = single ? [data.time] : data.time;
  check(Array.isArray(times) && times.length > 0, section + ".time");
  if (section === "daily") check(times.length === 7, "daily.time");
  const result: Row[] = times.map((time: unknown) => ({ time }));
  const fields = single ? currentUnits : section === "hourly" ? hourlyUnits : dailyUnits;
  for (const [key, unit] of Object.entries(fields)) {
    const raw = data[key];
    if (raw == null) continue;
    check(units[key] === unit, section + "_units." + key);
    const values: unknown = single ? [raw] : raw;
    check(Array.isArray(values) && values.length === times.length, section + "." + key);
    result.forEach((row, i) => {
      const value: unknown = values[i];
      if (value == null) return;
      check(typeof value === "number" && Number.isFinite(value), key);
      if (unit === "%") check(value >= 0 && value <= 100, key);
      if (unit === "mm" || unit === "m/s") check(value >= 0, key);
      if (key === "is_day") check(value === 0 || value === 1, key);
      if (key === "weather_code") check(Number.isInteger(value), key);
      row[key] = value;
    });
  }
  return result;
}

function required(row: Row, key: string): number {
  const value = row[key];
  check(typeof value === "number", key);
  return value;
}

function optional(value: unknown) {
  return typeof value === "number" ? value : undefined;
}

function observation(row: Row): MeteoObservation {
  const time = row.time;
  check(typeof time === "string" && /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/.test(time)
    && dateOnly(time.slice(0, 10)), "time");
  return {
    time,
    temperature_2m: required(row, "temperature_2m"),
    weather_code: required(row, "weather_code"),
    apparent_temperature: optional(row.apparent_temperature),
    relative_humidity_2m: optional(row.relative_humidity_2m),
    wind_speed_10m: optional(row.wind_speed_10m),
    precipitation: optional(row.precipitation),
    precipitation_probability: optional(row.precipitation_probability),
    is_day: optional(row.is_day),
  };
}

function day(row: Row): MeteoDay {
  const time = row.time;
  check(typeof time === "string" && dateOnly(time), "daily.time");
  const min = required(row, "temperature_2m_min");
  const max = required(row, "temperature_2m_max");
  const low = optional(row.apparent_temperature_min);
  const high = optional(row.apparent_temperature_max);
  check(min <= max && (low === undefined || high === undefined || low <= high), "daily range");
  return {
    time,
    temperature_2m_min: min,
    temperature_2m_max: max,
    weather_code: required(row, "weather_code"),
    apparent_temperature_min: low,
    apparent_temperature_max: high,
    precipitation_sum: optional(row.precipitation_sum),
    precipitation_probability_max: optional(row.precipitation_probability_max),
    wind_speed_10m_max: optional(row.wind_speed_10m_max),
  };
}

export function parseForecast(input: unknown): MeteoForecast {
  check(object(input), "response");
  const timezone = input.timezone;
  check(typeof timezone === "string" && timezone.trim(), "timezone");
  const current = observation(rows(input, "current")[0]);
  const hourly = rows(input, "hourly").map(observation);
  const daily = rows(input, "daily").map(day);
  for (let i = 1; i < daily.length; i++) {
    // Date-only ISO values are UTC calendar boundaries, independent of device time.
    check(Date.parse(daily[i].time) - Date.parse(daily[i - 1].time) === 86400000, "day sequence");
  }
  check(current.time.slice(0, 10) === daily[0].time, "current date");
  // Open-Meteo ISO timestamps use one fixed UTC offset, even across DST.
  // Compare city-local labels directly, without the device's timezone.
  let index = 0;
  for (const date of daily) {
    for (let hour = 0; hour < 24; hour++) {
      const expected = date.time + "T" + String(hour).padStart(2, "0") + ":00";
      check(hourly[index]?.time === expected, "expected hour " + expected);
      index++;
    }
  }
  check(index === hourly.length, "unexpected trailing hours");
  return { timezone, current, hourly, daily };
}
