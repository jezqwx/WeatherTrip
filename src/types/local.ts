export type City = { name: string; latitude: number; longitude: number };
export type Item = {
  id: string;
  name: string;
  packed: boolean;
  source: "manual" | "recommended";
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
  settings: { theme: "light" | "dark"; units: "C" | "F" };
};
export type Reading = {
  isDay?: boolean;
  time: string;
  temp: number;
  code: number;
};
export type Forecast = {
  current: Reading;
  hourly: Reading[];
  daily: (Reading & { min: number; max: number })[];
};
export type Cache = { city: City; updated: number; data: Forecast };
const str = (v: unknown) => typeof v === "string" && v.trim().length > 0;
const obj = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const list = (v: unknown, check: (x: unknown) => boolean) =>
  Array.isArray(v) && v.every(check);
export const city = (v: unknown) =>
  obj(v) &&
  str(v.name) &&
  typeof v.latitude === "number" &&
  Math.abs(v.latitude) <= 90 &&
  typeof v.longitude === "number" &&
  Math.abs(v.longitude) <= 180;
const item = (v: unknown) =>
  obj(v) &&
  str(v.id) &&
  str(v.name) &&
  typeof v.packed === "boolean" &&
  (v.source === "manual" || v.source === "recommended");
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
  (v.settings.theme === "light" || v.settings.theme === "dark") &&
  (v.settings.units === "C" || v.settings.units === "F");
const reading = (v: unknown) =>
  obj(v) &&
  typeof v.time === "string" &&
  Number.isFinite(Date.parse(v.time)) &&
  Number.isFinite(v.temp) &&
  (v.isDay === undefined || typeof v.isDay === "boolean") &&
  Number.isInteger(v.code);
export const cache = (v: unknown) =>
  obj(v) &&
  city(v.city) &&
  Number.isSafeInteger(v.updated) &&
  obj(v.data) &&
  reading(v.data.current) &&
  Array.isArray(v.data.hourly) &&
  v.data.hourly.length > 0 &&
  list(v.data.hourly, reading) &&
  Array.isArray(v.data.daily) &&
  v.data.daily.length === 7 &&
  list(
    v.data.daily,
    (x) =>
      obj(x) &&
      reading(x) &&
      typeof x.min === "number" &&
      typeof x.max === "number" &&
      Number.isFinite(x.min) &&
      Number.isFinite(x.max) &&
      x.min <= x.max,
  );
