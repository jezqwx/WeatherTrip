import { timed } from "./location";
import { Search } from "./workspace";
import { city, City } from "../types/local";
import { Loader } from "./offline";
type ResponseData = {
  current: {
    is_day?: 0 | 1;
    time: string;
    temperature_2m: number;
    weather_code: number;
  };
  hourly: {
    is_day?: (0 | 1)[];
    time: string[];
    temperature_2m: number[];
    weather_code: number[];
  };
  daily: {
    time: string[];
    temperature_2m_min: number[];
    temperature_2m_max: number[];
    weather_code: number[];
  };
};
function daylight(value?: number) {
  return value === 1 ? true : value === 0 ? false : undefined;
}
export const demoWeather: Loader = async ({ latitude, longitude }) => {
  const fields = "temperature_2m,weather_code,is_day";
  const response = await fetch(
    "https://api.open-meteo.com/v1/forecast?latitude=" +
      latitude +
      "&longitude=" +
      longitude +
      "&timezone=auto&current=" +
      fields +
      "&hourly=" +
      fields +
      "&daily=temperature_2m_min,temperature_2m_max,weather_code&forecast_days=7",
  );
  if (!response.ok) throw Error("Ошибка API");
  const {
    current: c,
    hourly: h,
    daily: d,
  }: ResponseData = await response.json();
  if (
    !Array.isArray(h.time) ||
    !Array.isArray(d.time) ||
    d.time.length !== 7 ||
    [h.temperature_2m, h.weather_code].some(
      (values) => !Array.isArray(values) || values.length !== h.time.length,
    ) ||
    [d.temperature_2m_min, d.temperature_2m_max, d.weather_code].some(
      (values) => !Array.isArray(values) || values.length !== 7,
    )
  )
    throw Error("Неполный прогноз");
  return {
    current: {
      time: c.time,
      temp: c.temperature_2m,
      code: c.weather_code,
      isDay: daylight(c.is_day),
    },
    hourly: h.time.map((time, i) => ({
      time,
      temp: h.temperature_2m[i],
      code: h.weather_code[i],
      isDay: daylight(h.is_day?.[i]),
    })),
    daily: d.time.map((time, i) => ({
      time,
      min: d.temperature_2m_min[i],
      max: d.temperature_2m_max[i],
      temp: d.temperature_2m_max[i],
      code: d.weather_code[i],
    })),
  };
};

export const searchCities: Search = async (q) => {
  const response = await timed(
    fetch(
      "https://geocoding-api.open-meteo.com/v1/search?language=ru&count=8&name=" +
        encodeURIComponent(q.trim()),
    ),
  );
  if (!response.ok) throw Error("Ошибка поиска");
  const json: {
    results?: (City & { country?: string; admin1?: string })[];
  } = await timed(response.json());
  return (json.results ?? [])
    .filter(city)
    .map(({ name, latitude, longitude, country, admin1 }) => ({
      name: [...new Set([name, admin1, country].filter(Boolean))].join(", "),
      latitude,
      longitude,
    }));
};
