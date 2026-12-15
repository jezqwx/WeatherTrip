import db from "@react-native-async-storage/async-storage";
import * as gps from "expo-location";
import NetInfo from "@react-native-community/netinfo";
import { locate, timed } from "../services/location";
import { user, last, hydrate, clearWeather } from "../services/storage";
import { load, watchNetwork, stale } from "../services/offline";
import { Local } from "../types/local";
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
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
