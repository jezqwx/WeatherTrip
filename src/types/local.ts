export type City = {
  name: string;
  latitude: number;
  longitude: number;
  country?: string;
  countryCode?: string;
  admin1?: string;
  timezone?: string;
  geocodingId?: number;
};

export const tripTypes = ["city", "beach", "business", "hiking", "other"] as const;
export type TripType = (typeof tripTypes)[number];
export function isTripType(value: unknown): value is TripType {
  return tripTypes.some((type) => type === value);
}

export type RecommendationReasonParams = {
  minTemperature?: number;
  maxTemperature?: number;
  precipitationProbability?: number;
  precipitationSum?: number;
  windSpeedMax?: number;
  durationDays?: number;
  tripType?: TripType;
  date?: string;
};

export type RecommendationMeta = {
  ruleId: string;
  itemKey: string;
  nameKey: string;
  reasonKey: string;
  reasonParams: RecommendationReasonParams;
  nameEdited?: boolean;
  quantityEdited?: boolean;
};

// Item IDs are scoped to a trip. One rule can suggest several distinct items.
export function recommendationId(ruleId: string, itemKey: string) {
  return `recommended:${encodeURIComponent(ruleId)}:${encodeURIComponent(itemKey)}`;
}

export type Item = {
  id: string;
  name: string;
  packed: boolean;
  source: "manual" | "recommended";
  quantity?: number;
  recommendation?: RecommendationMeta;
};

export type Trip = {
  id: string;
  city: City;
  start: string;
  end: string;
  parameters: Record<string, string>;
  items: Item[];
};
export type Local = {
  autoLocation?: boolean;
  favorites: City[];
  history: City[];
  trips: Trip[];
  selected: City | null;
  settings: { language?: "ru" | "en" | "kk"; theme: "light" | "dark"; units: "C" | "F" };
};
export type Reading = {
  isDay?: boolean;
  time: string;
  temp: number;
  code: number;
  feelsLike?: number;
  humidity?: number;
  windSpeed?: number;
  precipitation?: number;
  precipitationProbability?: number;
};
export type DailyReading = Reading & {
  min: number;
  max: number;
  precipitationSum?: number;
  precipitationProbabilityMax?: number;
  windSpeedMax?: number;
  feelsLikeMin?: number;
  feelsLikeMax?: number;
};

export type Forecast = {
  current: Reading;
  hourly: Reading[];
  daily: DailyReading[];
  timezone?: string;
};

export type Cache = { city: City; updated: number; data: Forecast };
const str = (v: unknown) => typeof v === "string" && v.trim().length > 0;
const obj = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const list = (v: unknown, check: (x: unknown) => boolean) =>
  Array.isArray(v) && v.every(check);
const optional = (v: unknown, check: (value: unknown) => boolean) =>
  v === undefined || check(v);
const finite = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v);
const nonNegative = (v: unknown) => finite(v) && v >= 0;
const percentage = (v: unknown) => finite(v) && v >= 0 && v <= 100;
const positiveInteger = (v: unknown) =>
  typeof v === "number" && Number.isSafeInteger(v) && v > 0;
function orderedTemperatures(min: unknown, max: unknown) {
  if (min === undefined) return optional(max, finite);
  if (max === undefined) return finite(min);
  return finite(min) && finite(max) && min <= max;
}

export const city = (v: unknown) =>
  obj(v) &&
  str(v.name) &&
  typeof v.latitude === "number" &&
  Math.abs(v.latitude) <= 90 &&
  typeof v.longitude === "number" &&
  Math.abs(v.longitude) <= 180 &&
  optional(v.country, str) &&
  optional(v.countryCode, str) &&
  optional(v.admin1, str) &&
  optional(v.timezone, str) &&
  optional(v.geocodingId, positiveInteger);

const reasonParams = (v: unknown) =>
  obj(v) &&
  orderedTemperatures(v.minTemperature, v.maxTemperature) &&
  optional(v.precipitationProbability, percentage) &&
  optional(v.precipitationSum, nonNegative) &&
  optional(v.windSpeedMax, nonNegative) &&
  optional(v.durationDays, positiveInteger) &&
  optional(v.tripType, isTripType) &&
  (v.date === undefined || (typeof v.date === "string" && dateOnly(v.date)));

const recommendation = (v: unknown) =>
  obj(v) &&
  str(v.ruleId) &&
  str(v.itemKey) &&
  str(v.nameKey) &&
  str(v.reasonKey) &&
  reasonParams(v.reasonParams) &&
  (v.nameEdited === undefined || typeof v.nameEdited === "boolean") &&
  (v.quantityEdited === undefined || typeof v.quantityEdited === "boolean");

const item = (v: unknown) =>
  obj(v) &&
  str(v.id) &&
  str(v.name) &&
  typeof v.packed === "boolean" &&
  (v.source === "manual" || v.source === "recommended") &&
  optional(v.quantity, positiveInteger) &&
  optional(v.recommendation, recommendation);
export function dateOnly(s: string) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString().slice(0, 10) === s
  );
}
function unique(v: unknown) {
  return (
    Array.isArray(v) &&
    new Set(v.map((x: unknown) => (obj(x) ? x.id : null))).size === v.length
  );
}
const trip = (v: unknown) =>
  obj(v) &&
  str(v.id) &&
  city(v.city) &&
  typeof v.start === "string" &&
  typeof v.end === "string" &&
  dateOnly(v.start) &&
  dateOnly(v.end) &&
  v.start <= v.end &&
  obj(v.parameters) &&
  // Preserve legacy strings. Check isTripType before using a value in new rules.
  Object.values(v.parameters).every((x) => typeof x === "string") &&
  list(v.items, item) &&
  unique(v.items);
export const local = (v: unknown) =>
  obj(v) &&
  list(v.favorites, city) &&
  list(v.history, city) &&
  list(v.trips, trip) &&
  unique(v.trips) &&
  (v.autoLocation === undefined || typeof v.autoLocation === "boolean") &&
  (v.selected === null || city(v.selected)) &&
  obj(v.settings) &&
  optional(v.settings.language, value => value === "ru" || value === "en" || value === "kk") &&
  (v.settings.theme === "light" || v.settings.theme === "dark") &&
  (v.settings.units === "C" || v.settings.units === "F");
const reading = (v: unknown) =>
  obj(v) &&
  typeof v.time === "string" &&
  Number.isFinite(Date.parse(v.time)) &&
  Number.isFinite(v.temp) &&
  (v.isDay === undefined || typeof v.isDay === "boolean") &&
  Number.isInteger(v.code) &&
  optional(v.feelsLike, finite) &&
  optional(v.humidity, percentage) &&
  optional(v.windSpeed, nonNegative) &&
  optional(v.precipitation, nonNegative) &&
  optional(v.precipitationProbability, percentage);

const dailyReading = (v: unknown) =>
  obj(v) &&
  reading(v) &&
  finite(v.min) &&
  finite(v.max) &&
  v.min <= v.max &&
  optional(v.precipitationSum, nonNegative) &&
  optional(v.precipitationProbabilityMax, percentage) &&
  optional(v.windSpeedMax, nonNegative) &&
  orderedTemperatures(v.feelsLikeMin, v.feelsLikeMax);

export const cache = (v: unknown) =>
  obj(v) &&
  city(v.city) &&
  Number.isSafeInteger(v.updated) &&
  obj(v.data) &&
  optional(v.data.timezone, str) &&
  reading(v.data.current) &&
  Array.isArray(v.data.hourly) &&
  v.data.hourly.length > 0 &&
  list(v.data.hourly, reading) &&
  Array.isArray(v.data.daily) &&
  v.data.daily.length === 7 &&
  list(v.data.daily, dailyReading);
