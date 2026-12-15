import { act } from "react";
import { createRoot } from "test-renderer";
import db from "@react-native-async-storage/async-storage";
import NetInfo from "@react-native-community/netinfo";
import { user } from "../services/storage";
import { empty } from "../services/workspace";
import { useLocal } from "../hooks/useLocal";
import { useWeather } from "../hooks/useWeather";
import App from "../../QaApp";
jest.mock("@react-native-async-storage/async-storage", () =>
  jest.requireActual(
    "@react-native-async-storage/async-storage/jest/async-storage-mock",
  ),
);
jest.mock("@react-native-community/netinfo", () => ({
  addEventListener: jest.fn(),
  refresh: jest.fn(),
}));
jest.mock("expo-location", () => ({}));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
const place = { name: "Алматы", latitude: 43, longitude: 76 };
let root: ReturnType<typeof createRoot>;
let emit: (s: { isConnected: boolean }) => void;
beforeEach(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  root = createRoot();
  await db.clear();
  (NetInfo.addEventListener as jest.Mock).mockImplementation((f) => {
    emit = f;
    f({ isConnected: false });
    return jest.fn();
  });
});
afterEach(async () => {
  await act(async () => root.unmount());
});
test("offline launch mounts six QA areas after hydration", async () => {
  await user.write({ ...empty, selected: place });
  await act(async () => root.render(<App />));
  const ui = root.container
    .queryAll(() => true)
    .flatMap((node) => [
      node.props.accessibilityLabel,
      ...node.children.filter((x) => typeof x === "string"),
    ])
    .join(" ");
  expect(ui).not.toContain("/ Проверка");
  expect(
    root.container.queryAll((node) => node.props.accessibilityRole === "tab"),
  ).toHaveLength(5);
  for (const text of [
    "Офлайн",
    "Нет сохранённого прогноза",
    "Поиск",
    "Багаж",
    "Настройки",
    "Избранное",
    "Поездки",
    "Погода",
  ])
    expect(ui).toContain(text);
});
test("mount after shutdown restores latest changes", async () => {
  let session!: ReturnType<typeof useLocal>;
  function Host() {
    session = useLocal();
    return null;
  }
  await act(async () => root.render(<Host />));
  await act(async () => {
    session.actions.search.choose(place);
    session.actions.settings.change({ theme: "light" });
  });
  expect(session.status).toBe("Сохранено");
  await act(async () => root.render(<></>));
  await act(async () => root.render(<Host />));
  expect(session.data?.settings.theme).toBe("light");
  expect(session.data?.selected).toEqual(place);
});
test("reconnect refreshes selected city exactly once", async () => {
  let weather!: ReturnType<typeof useWeather>;
  const reading = { time: "2026-12-15", temp: 2, code: 1 };
  const loader = jest.fn(async () => ({
    current: reading,
    hourly: [reading],
    daily: Array.from({ length: 7 }, () => ({ ...reading, min: 1, max: 3 })),
  }));
  function Host() {
    weather = useWeather(place, false, jest.fn(), loader);
    return null;
  }
  await act(async () => root.render(<Host />));
  expect(loader).not.toHaveBeenCalled();
  await act(async () => {
    emit({ isConnected: true });
    emit({ isConnected: true });
  });
  expect(loader).toHaveBeenCalledTimes(1);
  expect(weather.report?.source).toBe("api");
  await act(async () => emit({ isConnected: false }));
  expect(weather.report?.source).toBe("cache");
});
