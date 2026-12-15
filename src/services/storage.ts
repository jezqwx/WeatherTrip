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
export const user = entry<Local>(prefix + "user", local);
export const last = entry<City>(prefix + "location", city);
export const forecast = (c: City) =>
  entry<Cache>(
    weather + cityId(c),
    (v) => cache(v) && cityId((v as Cache).city) === cityId(c),
  );
export async function clearWeather() {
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
  let pending = Promise.resolve();
  const save = () => {
    try {
      const data = select(store.getState());
      const json = JSON.stringify(data);
      if (previous === json) return;
      previous = json;
      pending = pending
        .then(() => user.write(data))
        .catch((error) => {
          if (previous === json) previous = undefined;
          onError(error);
        });
    } catch (error) {
      onError(error);
    }
  };
  const stop = store.subscribe(save);
  return { stop, flush: () => pending, retry: save };
}
