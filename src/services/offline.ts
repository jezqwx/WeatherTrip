import NetInfo from "@react-native-community/netinfo";
import { City, Forecast, Cache, cache } from "../types/local";
import { beginWeather, forecast, nearby } from "./storage";
import { timed } from "./location";
export const stale = (updated: number, now = Date.now()) =>
  now < updated || now - updated >= 3600000;
export type Loader = (city: City) => Promise<Forecast>;
export type Report = {
  value: Cache | null;
  source: "api" | "cache" | "empty";
  warning?: string;
  refreshing?: boolean;
};
export async function load(
  city: City,
  online: boolean,
  fetchWeather: Loader,
  gps = false,
): Promise<Report> {
  const slot = forecast(city);
  if (online) {
    const claim = beginWeather(city);
    try {
      const data = await timed(fetchWeather(city));
      const value = { city, data, updated: Date.now() };
      if (!cache(value)) throw Error("Некорректный прогноз");
      if (!claim()) return { value, source: "api", warning: "Запрос заменён" };
      const warning = await slot.write(value).then(
        () => undefined,
        () => "Прогноз не сохранён",
      );
      return { value, source: "api", warning };
    } catch {
      claim();
    }
  }
  try {
    const value = await slot.read();
    if (!value && gps) {
      const close = await nearby(city);
      if (close)
        return {
          value: close,
          source: "cache",
          warning: "Сохранённая точка в пределах 1 км. Обновление недоступно",
        };
    }
    return {
      value,
      source: value ? "cache" : "empty",
      warning: online
        ? "Не удалось обновить погоду"
        : "Для обновления нужен интернет",
    };
  } catch {
    return { value: null, source: "empty", warning: "Ошибка чтения прогноза" };
  }
}
export function watchNetwork(update: (online: boolean) => void) {
  let previous: boolean | undefined;
  return NetInfo.addEventListener((s) => {
    if (
      s.isConnected === null &&
      s.isInternetReachable === null &&
      previous !== undefined
    )
      return;
    const online = s.isConnected !== false && s.isInternetReachable !== false;
    if (previous !== online) {
      previous = online;
      update(online);
    }
  });
}
