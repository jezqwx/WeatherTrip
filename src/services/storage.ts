import db from "@react-native-async-storage/async-storage";
import { cache, city, local, Cache, City, Local } from "../types/local";
const prefix = "@weathertrip/v1/";
const weather = prefix + "weather/";
export const cityId = (c: City) => c.latitude + "," + c.longitude;
function entry<T>(key: string, valid: (x: unknown) => boolean) {
  return {
    async read(): Promise<T | null> {
      const raw = await db.getItem(key);
      if (raw === null) return null;
      const value: unknown = JSON.parse(raw);
      if (!valid(value)) throw Error("Повреждены локальные данные");
      return value as T;
    },
    async write(value: T) {
      if (!valid(value)) throw Error("Неверные данные");
      await db.setItem(key, JSON.stringify(value));
    },
    async remove() {
      await db.removeItem(key);
    },
  };
}
const primary = entry<Local>(prefix + "user", local);
const backup = entry<Local>(prefix + "previous", local);
export const user = {
  ...primary,
  async write(data: Local) {
    if (!local(data)) throw Error("Неверные данные");
    const previous = await primary.read();
    if (previous) await backup.write(previous);
    await primary.write(data);
  },
  async remove() {
    await backup.remove();
    await primary.remove();
  },
};
// Explicit recovery only. A transient read failure must never roll back good data.
export async function recover() {
  try {
    if (await primary.read()) return;
  } catch (error) {
    if (
      !(error instanceof SyntaxError) &&
      !(
        error instanceof Error &&
        error.message === "Повреждены локальные данные"
      )
    )
      throw error;
  }
  const data = await backup.read();
  if (!data) throw Error("Нет резервной копии");
  await primary.write(data);
}
export const last = entry<City>(prefix + "location", city);
export const forecast = (c: City) =>
  entry<Cache>(
    weather + cityId(c),
    (v) => cache(v) && cityId((v as Cache).city) === cityId(c),
  );
// Invalidate unfinished requests before removing persisted forecasts.
const requests = new Map<string, symbol>();
export function beginWeather(c: City) {
  const key = cityId(c),
    token = Symbol();
  requests.set(key, token);
  return () => {
    if (requests.get(key) !== token) return false;
    requests.delete(key);
    return true;
  };
}
export async function clearWeather() {
  requests.clear();
  const keys = await db.getAllKeys();
  await Promise.all(
    keys.filter((k) => k.startsWith(weather)).map((k) => db.removeItem(k)),
  );
}
export async function hydrate<S>(
  store: { getState: () => S; subscribe: (listener: () => void) => () => void },
  select: (s: S) => Local,
  restore: (data: Local) => void,
  onError: (error: unknown) => void,
  status?: (value: "saving" | "saved") => void,
) {
  let previous: string | undefined;
  try {
    const saved = await user.read();
    if (saved) restore(saved);
    previous = JSON.stringify(select(store.getState()));
  } catch (error) {
    onError(error);
    return null;
  }
  let revision = 0;
  let pending = Promise.resolve();
  const save = () => {
    try {
      const data = select(store.getState());
      const json = JSON.stringify(data);
      if (previous === json) return;
      previous = json;
      const ticket = ++revision;
      status?.("saving");
      pending = pending
        .then(() => user.write(data))
        .then(() => {
          if (ticket === revision) status?.("saved");
        })
        .catch((error) => {
          if (ticket !== revision) return;
          previous = undefined;
          onError(error);
        });
    } catch (error) {
      onError(error);
    }
  };
  const stop = store.subscribe(save);
  return { stop, flush: () => pending, retry: save };
}

// Allow small GPS drift only. Manual selections always use the exact key.
export async function nearby(c: City) {
  const keys = await db.getAllKeys();
  const scale = Math.cos((c.latitude * Math.PI) / 180);
  const points = keys
    .filter((k) => k.startsWith(weather))
    .map((k) => {
      const [latitude, longitude] = k
        .slice(weather.length)
        .split(",")
        .map(Number);
      return {
        latitude,
        longitude,
        distance:
          111320 *
          Math.hypot(latitude - c.latitude, (longitude - c.longitude) * scale),
      };
    })
    .filter((p) => p.distance <= 1000)
    .sort((a, b) => a.distance - b.distance);
  for (const point of points.slice(0, 5)) {
    const value = await forecast({ ...c, ...point })
      .read()
      .catch(() => null);
    if (value) return value;
  }
  return null;
}
