import type { DailyReading, Forecast, Reading } from "../../types/local";
import type { MeteoForecast, MeteoObservation } from "../../types/openMeteo";

function reading(row: MeteoObservation): Reading {
  return {
    time: row.time,
    temp: row.temperature_2m,
    code: row.weather_code,
    isDay: row.is_day === undefined ? undefined : row.is_day === 1,
    feelsLike: row.apparent_temperature,
    humidity: row.relative_humidity_2m,
    windSpeed: row.wind_speed_10m,
    precipitation: row.precipitation,
    precipitationProbability: row.precipitation_probability,
  };
}

export function mapForecast(data: MeteoForecast): Forecast {
  const current = reading(data.current);
  const hourly = data.hourly.map(reading);
  // Both timestamps are city-local ISO strings. Never use the phone's timezone.
  const hour = current.time.slice(0, 13) + ":00";
  current.precipitationProbability = hourly.find((h) => h.time === hour)?.precipitationProbability;
  const daily = data.daily.map((day): DailyReading => ({
    time: day.time,
    code: day.weather_code,
    min: day.temperature_2m_min,
    max: day.temperature_2m_max,
    temp: day.temperature_2m_max,
    feelsLikeMin: day.apparent_temperature_min,
    feelsLikeMax: day.apparent_temperature_max,
    precipitationSum: day.precipitation_sum,
    precipitationProbabilityMax: day.precipitation_probability_max,
    windSpeedMax: day.wind_speed_10m_max,
  }));
  return { timezone: data.timezone, current, hourly, daily };
}
