import db from "@react-native-async-storage/async-storage";
import * as gps from "expo-location";
import NetInfo from "@react-native-community/netinfo";
import { locate, timed } from "../services/location";
import {
  user,
  last,
  hydrate,
  clearWeather,
  recover,
  forecast,
} from "../services/storage";
import { load, watchNetwork, stale } from "../services/offline";
import { Local, dateOnly } from "../types/local";

import { empty, progress, screens } from "../services/workspace";

import { demoWeather, searchCities } from "../services/demoWeather";
jest.mock("@react-native-async-storage/async-storage", () =>
  jest.requireActual(
    "@react-native-async-storage/async-storage/jest/async-storage-mock",
  ),
);
jest.mock("@react-native-community/netinfo", () => ({
  addEventListener: jest.fn(),
}));
jest.mock("expo-location", () => ({
  Accuracy: { Balanced: 3 },
  getForegroundPermissionsAsync: jest.fn(),
  requestForegroundPermissionsAsync: jest.fn(),
  hasServicesEnabledAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
  reverseGeocodeAsync: jest.fn(),
}));
const city = { latitude: 43, longitude: 76, name: "Алматы" };
const local: Local = {
  selected: city,
  favorites: [city],
  history: [city],
  settings: { theme: "dark", units: "C" },
  trips: [
    {
      city,
      id: "1",
      start: "2026-01-01",
      end: "2026-01-02",
      parameters: {},
      items: [{ name: "Книга", packed: true, id: "2", source: "manual" }],
    },
  ],
};
const current = { time: "2026-01-01", temp: 1, code: 2 };
const api = async () => ({
  current,
  hourly: [current],
  daily: Array.from({ length: 7 }, () => ({ ...current, min: 0, max: 2 })),
});
beforeEach(async () => {
  await db.clear();
  jest.clearAllMocks();
  (gps.getForegroundPermissionsAsync as jest.Mock).mockResolvedValue({
    granted: false,
    canAskAgain: true,
  });
  (gps.requestForegroundPermissionsAsync as jest.Mock).mockResolvedValue({
    granted: true,
  });
  (gps.hasServicesEnabledAsync as jest.Mock).mockResolvedValue(true);
  (gps.getCurrentPositionAsync as jest.Mock).mockResolvedValue({
    coords: city,
  });
  (gps.reverseGeocodeAsync as jest.Mock).mockResolvedValue([
    { city: city.name },
  ]);
});
test("grant and persist GPS", async () => {
  expect(await locate()).toEqual({ status: "ok", place: city, saved: true });
  expect(await last.read()).toEqual(city);
});
test("deny", async () => {
  (gps.requestForegroundPermissionsAsync as jest.Mock).mockResolvedValue({
    granted: false,
    canAskAgain: true,
  });
  expect(await locate()).toEqual({ status: "denied" });
  expect(gps.getCurrentPositionAsync).not.toHaveBeenCalled();
});
test("blocked", async () => {
  (gps.getForegroundPermissionsAsync as jest.Mock).mockResolvedValue({
    granted: false,
    canAskAgain: false,
  });
  expect((await locate()).status).toBe("blocked");
  expect(gps.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
});
test("disabled GPS", async () => {
  jest.mocked(gps.hasServicesEnabledAsync).mockResolvedValue(false);
  expect((await locate()).status).toBe("disabled");
});
test("deadline", async () => {
  await expect(timed(new Promise(() => {}), 2)).rejects.toThrow("timeout");
});
test("roundtrip and delete", async () => {
  await user.write(local);
  expect(await user.read()).toEqual(local);
  await user.remove();
  expect(await user.read()).toBeNull();
});
test.each(["{", "{}"])("invalid record %s blocks writes", async (raw) => {
  await user.write(local);
  const [key] = await db.getAllKeys();
  await db.setItem(key, raw);
  const subscribe = jest.fn();
  expect(
    await hydrate(
      { getState: () => local, subscribe },
      (x) => x,
      jest.fn(),
      jest.fn(),
    ),
  ).toBeNull();
  expect(subscribe).not.toHaveBeenCalled();
});
test("restore packed item before subscribe and serialize edits", async () => {
  await user.write(local);
  let state = { ...local, trips: [] } as Local;
  let notify: () => void = () => {};
  const bridge = await hydrate(
    {
      getState: () => state,
      subscribe: (f) => {
        expect(state.trips[0].items[0].packed).toBe(true);
        notify = f;
        return jest.fn();
      },
    },
    (x) => x,
    (x) => {
      state = x;
    },
    jest.fn(),
  );
  state = { ...state, history: [] };
  notify();
  state = { ...state, settings: { theme: "light", units: "F" } };
  notify();
  await bridge?.flush();
  expect(await user.read()).toEqual(state);
});
test("offline without cache skips API", async () => {
  const fn = jest.fn(api);
  expect((await load(city, false, fn)).source).toBe("empty");
  expect(fn).not.toHaveBeenCalled();
});
test("offline cache separated by city", async () => {
  await load(city, true, api);
  expect((await load(city, false, api)).value?.data).toEqual(await api());
  expect((await load({ ...city, latitude: 42 }, false, api)).value).toBeNull();
});
test("network failure falls back", async () => {
  await load(city, true, api);
  expect(
    (
      await load(city, true, async () => {
        throw Error();
      })
    ).source,
  ).toBe("cache");
});
test("weather purge preserves trips", async () => {
  await user.write(local);
  await load(city, true, api);
  await clearWeather();
  expect((await load(city, false, api)).value).toBeNull();
  expect(await user.read()).toEqual(local);
});
test("cache TTL", () => {
  expect(stale(1, 3600000)).toBe(false);
  expect(stale(1, 3600001)).toBe(true);
});
test("storage failure keeps API result", async () => {
  jest.mocked(db.setItem).mockRejectedValueOnce(Error());
  expect(await load(city, true, api)).toMatchObject({
    source: "api",
    warning: "Прогноз не сохранён",
  });
});
test("reconnect once", () => {
  const update = jest.fn();
  watchNetwork(update);
  const emit = (NetInfo.addEventListener as jest.Mock).mock.calls[0][0] as (s: {
    isConnected: boolean;
  }) => void;
  for (const isConnected of [false, true, true]) emit({ isConnected });
  expect(update.mock.calls).toEqual([[false], [true]]);
});
test("settings return does not repeat permission prompt", async () => {
  expect((await locate(false)).status).toBe("denied");
  expect(gps.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
});
test("already granted skips prompt and geocoder failure preserves coordinates", async () => {
  (gps.getForegroundPermissionsAsync as jest.Mock).mockResolvedValueOnce({
    granted: true,
  });
  jest.mocked(gps.reverseGeocodeAsync).mockRejectedValueOnce(Error());
  expect(await locate(false)).toMatchObject({
    status: "ok",
    place: { name: "43.000, 76.000" },
  });
  expect(gps.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
});
test("bad coordinates cannot replace last GPS", async () => {
  await last.write(city);
  (gps.getCurrentPositionAsync as jest.Mock).mockResolvedValueOnce({
    coords: { ...city, latitude: 100 },
  });
  expect((await locate()).status).toBe("unavailable");
  expect(await last.read()).toEqual(city);
});
test("GPS timeout is distinct from access denial", async () => {
  jest.useFakeTimers();
  try {
    jest
      .mocked(gps.getCurrentPositionAsync)
      .mockReturnValueOnce(new Promise(() => {}));
    const result = locate();
    await jest.advanceTimersByTimeAsync(15001);
    expect((await result).status).toBe("timeout");
  } finally {
    jest.useRealTimers();
  }
});
test("previous snapshot restores malformed JSON only on explicit request", async () => {
  await user.write(local);
  await user.write({ ...local, trips: [] });
  const key = (await db.getAllKeys()).find((k) => k.endsWith("/user"))!;
  await db.setItem(key, "{");
  await expect(user.read()).rejects.toThrow();
  await recover();
  expect(await user.read()).toEqual(local);
});
test("recovery never replaces valid primary", async () => {
  await user.write(local);
  await user.write(empty);
  await recover();
  expect(await user.read()).toEqual(empty);
});
test("retry after disk failure writes latest state", async () => {
  let state = empty;
  const error = jest.fn();
  const b = await hydrate(
    { getState: () => state, subscribe: () => jest.fn() },
    (x) => x,
    jest.fn(),
    error,
  );
  state = local;
  jest.mocked(db.setItem).mockRejectedValueOnce(Error());
  b?.retry();
  await b?.flush();
  expect(error).toHaveBeenCalledTimes(1);
  b?.retry();
  await b?.flush();
  expect(await user.read()).toEqual(local);
});
test("read failure blocks subscription", async () => {
  jest.mocked(db.getItem).mockRejectedValueOnce(Error());
  const subscribe = jest.fn();
  expect(
    await hydrate(
      { getState: () => empty, subscribe },
      (x) => x,
      jest.fn(),
      jest.fn(),
    ),
  ).toBeNull();
  expect(subscribe).not.toHaveBeenCalled();
});
test("screen actions survive restart with multiple trips and recommendations", async () => {
  let state = empty;
  const a = screens(
    () => state,
    (v) => {
      state = v;
    },
  );
  a.search.choose(city);
  a.search.choose(city);
  a.favorites.toggle(city);
  a.planner.save(local.trips[0]);
  a.planner.save({
    ...local.trips[0],
    id: "two",
    items: [],
    parameters: { notes: "горы" },
  });
  a.checklist.put("two", {
    id: "x",
    name: "Куртка",
    source: "recommended",
    packed: false,
  });
  a.checklist.toggle("two", "x");
  a.settings.change({ theme: "light", units: "F" });
  await user.write(state);
  const saved = await user.read();
  expect(saved?.history).toEqual([city]);
  expect(saved?.favorites).toEqual([city]);
  expect(saved?.trips[0].items[0]).toMatchObject({
    packed: true,
    source: "recommended",
  });
  expect(saved?.trips[1]).toEqual(local.trips[0]);
  expect(saved?.settings).toEqual({ theme: "light", units: "F" });
  expect(progress(saved!.trips[0].items).percent).toBe(100);
  a.checklist.remove("two", "x");
  expect(progress(state.trips[0].items).percent).toBe(0);
  a.planner.remove("two");
  expect(state.trips).toEqual(local.trips);
});
test("reject impossible calendar dates and duplicate ids", async () => {
  expect(dateOnly("2026-02-29")).toBe(false);
  expect(dateOnly("2028-02-29")).toBe(true);
  await expect(
    user.write({ ...local, trips: [...local.trips, ...local.trips] }),
  ).rejects.toThrow();
});
test("GPS drift fallback is bounded and manual lookup is exact", async () => {
  await load(city, true, api);
  const near = { ...city, latitude: 43.001 };
  expect((await load(near, false, api)).source).toBe("empty");
  expect((await load(near, false, api, true)).source).toBe("cache");
  expect((await load({ ...city, latitude: 44 }, false, api, true)).source).toBe(
    "empty",
  );
});
test("invalid API data preserves previous cache", async () => {
  await load(city, true, api);
  expect(
    (await load(city, true, async () => ({ ...(await api()), daily: [] })))
      .source,
  ).toBe("cache");
});
test("late response cannot overwrite a newer forecast", async () => {
  let resolve!: (data: Awaited<ReturnType<typeof api>>) => void;
  const first = load(
    city,
    true,
    () =>
      new Promise((r) => {
        resolve = r;
      }),
  );
  await load(city, true, async () => ({
    ...(await api()),
    current: { ...current, temp: 12 },
  }));
  resolve(await api());
  await first;
  expect((await forecast(city).read())?.data.current.temp).toBe(12);
});
test("purge invalidates pending request", async () => {
  let resolve!: (data: Awaited<ReturnType<typeof api>>) => void;
  const first = load(
    city,
    true,
    () =>
      new Promise((r) => {
        resolve = r;
      }),
  );
  await clearWeather();
  resolve(await api());
  await first;
  expect(await forecast(city).read()).toBeNull();
});
test("forecast adapter passes coordinates and maps daily limits", async () => {
  const mock = jest.spyOn(globalThis, "fetch").mockResolvedValueOnce({
    ok: true,
    json: async () => ({
      current: {
        time: current.time,
        temperature_2m: 8,
        weather_code: 1,
        is_day: 0,
      },
      hourly: {
        time: [current.time],
        temperature_2m: [9],
        weather_code: [2],
        is_day: [1],
      },
      daily: {
        time: Array.from({ length: 7 }, (_, i) => "2026-01-0" + (i + 1)),
        temperature_2m_min: Array(7).fill(-2),
        temperature_2m_max: Array(7).fill(10),
        weather_code: Array(7).fill(3),
      },
    }),
  } as Response);
  try {
    const report = await load(city, true, demoWeather);
    expect(mock).toHaveBeenCalledWith(
      expect.stringContaining("latitude=43&longitude=76"),
    );
    expect(report.value?.data.daily[6]).toMatchObject({
      min: -2,
      max: 10,
      time: "2026-01-07",
    });
    expect(report.value?.data.hourly[0].temp).toBe(9);
    expect(report.value?.data.current.isDay).toBe(false);
    expect(report.value?.data.hourly[0].isDay).toBe(true);
    expect((await forecast(city).read())?.data.current.isDay).toBe(false);
  } finally {
    mock.mockRestore();
  }
});
test("city search encodes Cyrillic and ignores invalid coordinates", async () => {
  const mock = jest.spyOn(globalThis, "fetch").mockResolvedValueOnce({
    ok: true,
    json: async () => ({ results: [city, { ...city, latitude: 91 }] }),
  } as Response);
  try {
    expect(await searchCities(city.name)).toEqual([city]);
    expect(mock).toHaveBeenCalledWith(
      expect.stringContaining(encodeURIComponent(city.name)),
    );
  } finally {
    mock.mockRestore();
  }
});
test("manual selection disables automatic GPS and deduplicates favorites by coordinates", () => {
  let state = empty;
  const a = screens(
    () => state,
    (v) => {
      state = v;
    },
  );
  a.home.select(city, true);
  expect(state.autoLocation).toBe(true);
  a.search.choose(city);
  expect(state.autoLocation).toBe(false);
  a.favorites.toggle(city);
  a.favorites.toggle({ ...city, name: "Almaty" });
  expect(state.favorites).toHaveLength(0);
});
