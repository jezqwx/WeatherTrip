import { useEffect, useState, useRef, useCallback } from "react";
import { AppState } from "react-native";
import NetInfo from "@react-native-community/netinfo";
import { City } from "../types/local";
import { locate, settings } from "../services/location";
import { load, Loader, Report, watchNetwork, stale } from "../services/offline";
import { cityId, clearWeather, last } from "../services/storage";

const messages = {
  blocked: "Разрешите доступ в настройках приложения",
  denied: "Доступ отклонён. Выберите город вручную",
  disabled: "Включите службы геолокации устройства",
  timeout: "Время ожидания GPS истекло",
  unavailable: "Координаты недоступны",
};
export function useWeather(
  selected: City | null,
  automatic: boolean,
  choose: (c: City, gps: boolean) => void,
  loader: Loader,
) {
  const [online, setOnline] = useState<boolean | null>(null),
    [notice, note] = useState(""),
    [busy, setBusy] = useState(false),
    [attempt, bump] = useState(0);
  const [result, show] = useState<{ key: string; report: Report }>();
  const key = selected ? cityId(selected) : "";
  const report = result?.key === key ? result.report : undefined;
  const generation = useRef(0),
    gps = useRef(0),
    returning = useRef(false),
    running = useRef(false);
  const current = useRef({ automatic, selected, choose });
  useEffect(() => {
    current.current = { automatic, selected, choose };
  }, [automatic, selected, choose]);
  const retry = useCallback(() => bump((n) => n + 1), []);
  function manual(c: City) {
    gps.current++;
    returning.current = false;
    setBusy(false);
    note("");
    choose(c, false);
    retry();
  }
  const detect = useCallback(async (request = true) => {
    if (running.current) return;
    running.current = true;
    const id = ++gps.current;
    setBusy(true);
    note("Определяем город…");
    const r = await locate(request);
    running.current = false;
    if (id !== gps.current) return;
    setBusy(false);
    if (r.status !== "ok") {
      const fallback = current.current.selected
        ? null
        : await last.read().catch(() => null);
      if (id !== gps.current) return;
      if (fallback) current.current.choose(fallback, true);
      note(
        messages[r.status] +
          (fallback || current.current.automatic
            ? " · Последний сохранённый выбор"
            : ""),
      );
      return;
    }
    note(
      r.saved ? "Местоположение определено" : "Не удалось сохранить координаты",
    );
    current.current.choose(r.place, true);
  }, []);
  async function openSettings() {
    returning.current = true;
    try {
      await settings();
    } catch {
      returning.current = false;
      note("Откройте системные настройки вручную");
    }
  }
  useEffect(() => {
    const cancelGps = () => {
      gps.current++;
      running.current = false;
    };
    const stop = watchNetwork(setOnline);
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active") return;
      void NetInfo.refresh().catch(() => undefined);
      if (returning.current || current.current.automatic) {
        returning.current = false;
        void detect(false);
      }
      retry();
    });
    if (current.current.automatic || !current.current.selected)
      void detect(!current.current.selected);
    return () => {
      stop();
      sub.remove();
      cancelGps();
    };
    // Automatic detection runs once at hydration. Selecting a city must not retrigger GPS.
  }, [detect, retry]);
  useEffect(() => {
    if (!selected || online === null) return;
    const id = ++generation.current;
    let active = true;
    const publish = (r: Report) => {
      if (active && id === generation.current) show({ key, report: r });
    };

    async function refresh(c: City, connected: boolean) {
      const copy = await load(c, false, loader, automatic);
      if (!active || id !== generation.current) return;
      if (!connected) {
        publish(copy);
        return;
      }
      if (copy.value)
        publish({ ...copy, refreshing: true, warning: "Обновляем прогноз…" });
      publish(await load(c, true, loader, automatic));
    }
    void refresh(selected, online);
    return () => {
      active = false;
    };
  }, [selected, online, attempt, loader, key, automatic]);
  useEffect(() => {
    if (!online || report?.source !== "api" || !report.value) return;
    const updated = report.value.updated;
    const timer = setInterval(() => {
      if (stale(updated)) retry();
    }, 30000);
    return () => clearInterval(timer);
  }, [online, report, retry]);
  async function clear() {
    generation.current++;
    try {
      await clearWeather();
      show({
        key,
        report: { source: "empty", value: null, warning: "Кэш очищен" },
      });
    } catch {
      note("Не удалось очистить кэш");
      retry();
    }
  }
  return {
    online,
    notice,
    busy,
    detect,
    manual,
    openSettings,
    report,
    retry,
    clear,
  };
}
