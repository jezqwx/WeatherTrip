// Requested variables and expected wire units, shared by the URL and parser.
export const currentUnits = {
  temperature_2m: "°C",
  apparent_temperature: "°C",
  relative_humidity_2m: "%",
  wind_speed_10m: "m/s",
  precipitation: "mm",
  weather_code: "wmo code",
  is_day: "",
} as const;

export const hourlyUnits = { ...currentUnits, precipitation_probability: "%" } as const;
export const dailyUnits = {
  temperature_2m_min: "°C",
  temperature_2m_max: "°C",
  apparent_temperature_min: "°C",
  apparent_temperature_max: "°C",
  precipitation_sum: "mm",
  precipitation_probability_max: "%",
  wind_speed_10m_max: "m/s",
  weather_code: "wmo code",
} as const;

// Checked rows after aligning the API's parallel arrays by timestamp.
export type MeteoObservation = {
  time: string;
  temperature_2m: number;
  weather_code: number;
  apparent_temperature?: number;
  relative_humidity_2m?: number;
  wind_speed_10m?: number;
  precipitation?: number;
  is_day?: number;
  precipitation_probability?: number;
};

export type MeteoDay = {
  time: string;
  temperature_2m_min: number;
  temperature_2m_max: number;
  weather_code: number;
  apparent_temperature_min?: number;
  apparent_temperature_max?: number;
  precipitation_sum?: number;
  precipitation_probability_max?: number;
  wind_speed_10m_max?: number;
};

export type MeteoForecast = {
  timezone: string;
  current: MeteoObservation;
  hourly: MeteoObservation[];
  daily: MeteoDay[];
};
