import { act } from "react";
import { createRoot } from "test-renderer";
import { Provider } from "react-redux";
import db from "@react-native-async-storage/async-storage";
import i18n from "../i18n";
import WeatherScreen from "../screens/weather/WeatherScreen";
import SettingsScreen from "../screens/settings/SettingsScreen";
import { CityPicker } from "../screens/search/SearchScreen";
import { store } from "../store/store";
import { workspaceActions } from "../store/workspaceAdapter";
import { restoreLocal } from "../store/slices/tripSlice";
import { empty } from "../services/workspace";
import { user } from "../services/storage";
import { itemTitle, explanation, previewRows } from "../utils/packingView";
import { weatherDay } from "../utils/weatherView";
import { generatePacking } from "../services/packing/generator";
import type { Cache, Trip } from "../types/local";

jest.mock("react-redux", () => jest.requireActual("react-redux/alternate-renderers"));
jest.mock("@react-native-async-storage/async-storage", () =>
  jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.mock("@react-native-community/netinfo", () => ({}));
jest.mock("expo-location", () => ({}));
jest.mock("expo-localization", () => ({ getLocales: () => [{ languageCode: "ru" }] }));
jest.mock("react-native-safe-area-context", () =>
  jest.requireActual("react-native-safe-area-context/jest/mock").default);
jest.mock("@react-navigation/native", () => ({ useNavigation: () => ({ navigate: jest.fn() }) }));
jest.mock("../providers/WeatherProvider", () => ({
  useWeatherContext: () => ({ online: false, notice: "", report: { source: "cache", value: mockCache } }),
}));

const city = { name: "Astana", latitude: 51.17, longitude: 71.45 };
const trip: Trip = { id: "test", start: "2026-12-16", end: "2026-12-18", city,
  items: [], parameters: { tripType: "hiking" } };
const mockCache: Cache = {
  city, updated: Date.now(),
  data: {
    current: { time: "2026-12-16T12:15", temp: -7, code: 71, windSpeed: 0, humidity: 0 },
    hourly: [{ time: "2026-12-16T12:00", temp: -8, code: 71 },
      { time: "2026-12-17T00:00", temp: 0, code: 3 }],
    daily: Array.from({ length: 7 }, (_, i) => ({
      time: "2026-12-" + (16 + i), min: -15, max: 3, temp: 3, code: 71, precipitationSum: 0,
    })),
  },
};

let root: ReturnType<typeof createRoot>;
beforeEach(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  await db.clear();
  await i18n.changeLanguage("en");
  store.dispatch(restoreLocal({ ...empty, selected: city, history: [city] }));
  root = createRoot();
});
afterEach(async () => { await act(async () => root.unmount()); });

test("cached city renders offline with a real zero, updates units and switches locale", async () => {
  await act(async () => root.render(<Provider store={store}><WeatherScreen/></Provider>));
  const output = () => JSON.stringify(root.container.toJSON());
  expect(output()).toContain("Astana");
  expect(output()).toContain("Offline");
  expect(output()).toContain("-7°");
  expect(output()).toContain("0%");
  await act(async () => { workspaceActions.settings.change({ units: "F" }); await i18n.changeLanguage("kk"); });
  expect(output()).toContain("19°");
  expect(output()).toContain("Ылғалдылық");
});

test("calendar scopes hours to city date and keeps unknown metrics absent", () => {
  const tomorrow = weatherDay(mockCache, "2026-12-17");
  expect(tomorrow.hours.map(h => h.temp)).toEqual([0]);
  expect(tomorrow.amount).toBe(0);
  expect(tomorrow.wind).toBeUndefined();
  expect(tomorrow.reading.temp).toBe(3);
});

test("offline picker retains history and settings use existing storage", async () => {
  await act(async () => root.render(<Provider store={store}>
    <CityPicker back={jest.fn()} select={jest.fn()}/><SettingsScreen/>
  </Provider>));
  // Only rendered text belongs in this assertion. Virtualized lists carry React elements in their props.
  function visibleText(node: import("test-renderer").JsonNode): string {
    return typeof node === "string" ? node : node.children.map(visibleText).join(" ");
  }
  const tree = root.container.toJSON();
  if (!tree) throw Error("Expected offline search and settings");
  const output = visibleText(tree);
  expect(output).toContain("Search history");
  expect(output).toContain("Astana");
  await act(async () => { workspaceActions.settings.change({ language: "kk", theme: "light", units: "F" }); });
  await user.write(store.getState().trip);
  expect((await user.read())?.settings).toEqual({ language: "kk", theme: "light", units: "F" });
});

test.each(["kk", "en", "ru"])("packing preview in %s preserves QA edits and requires consent for packed increases", language => {
  const t = i18n.getFixedT(language);
  const { suggestions } = generatePacking(trip, { source: "cache", value: mockCache }, Date.now());
  for (const item of suggestions) {
    expect(itemTitle(t, item)).not.toContain("packing.");
    expect(explanation(t, item, "F")).not.toMatch(/packing\.|\{\{/);
    expect(explanation(t, item, "F")).not.toEqual(t("ui.suggested"));
  }
  const socks = suggestions.find(i => i.recommendation?.itemKey === "socks");
  if (!socks) throw Error("Missing socks");
  const custom = { ...socks, name: "Merino", packed: true, quantity: 2 };
  expect(itemTitle(t, custom)).toBe("Merino");
  expect(previewRows([custom], [socks], t)[0]).toMatchObject({ increase: true, optional: true });
});
