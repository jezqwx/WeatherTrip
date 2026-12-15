import { Loader } from "./offline";
type ResponseData = {
  current: { time: string; temperature_2m: number; weather_code: number };
  hourly: { time: string[]; temperature_2m: number[]; weather_code: number[] };
  daily: {
    time: string[];
    temperature_2m_min: number[];
    temperature_2m_max: number[];
    weather_code: number[];
  };
};
export const demoWeather: Loader = async ({ latitude, longitude }) => {
  const fields = "temperature_2m,weather_code";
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
  return {
    current: { time: c.time, temp: c.temperature_2m, code: c.weather_code },
    hourly: h.time.map((time, i) => ({
      time,
      temp: h.temperature_2m[i],
      code: h.weather_code[i],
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
