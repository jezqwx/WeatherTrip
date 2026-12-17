import { act } from "react";
import { AccessibilityInfo, Animated } from "react-native";
import { createRoot } from "test-renderer";
import { WeatherProvider } from "../providers/WeatherProvider";
import { WeatherEffect } from "../components/weather/WeatherMotion";

let mockRefreshing = false;
let mockCode = 61;
let mockDay = "2026-12-17";
let mockDaylight = true;
let mockFocused = true;
jest.mock("@react-navigation/native", () => ({ useIsFocused: () => mockFocused }));
jest.mock("../store/hooks", () => ({
  useAppSelector: () => ({ name: "Astana", latitude: 51, longitude: 71 }),
}));
jest.mock("../store/workspaceAdapter", () => ({ workspaceActions: { home: {} } }));
jest.mock("../services/storage", () => ({ cityId: () => "51,71" }));
jest.mock("../services/offline", () => ({}));
jest.mock("../hooks/useWeather", () => ({
  useWeather: () => ({
    report: {
      refreshing: mockRefreshing,
      value: { data: {
        current: { time: mockDay + "T09:00", code: mockCode, isDay: mockDaylight },
        hourly: [], daily: [{ time: mockDay, code: mockCode }],
      } },
    },
  }),
}));

test("the same effect survives cache refresh and does not replay for equivalent forecasts", async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  jest.useFakeTimers();
  const root = createRoot();
  const finishes: (() => void)[] = [];
  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
  jest.spyOn(Animated, "timing").mockImplementation((_, config) => ({
    start: done => {
      expect(config.duration).toBe(2600);
      expect(config.useNativeDriver).toBe(true);
      finishes.push(() => done?.({ finished: true }));
    },
    stop: jest.fn(), reset: jest.fn(),
  }));
  async function render(code: number, refreshing = false, daylight = true) {
    mockCode = code;
    mockRefreshing = refreshing;
    mockDaylight = daylight;
    await act(async () => root.render(<WeatherProvider><WeatherEffect/></WeatherProvider>));
    await act(async () => { jest.advanceTimersByTime(30); });
  }
  const effects = () => JSON.stringify(root.container.toJSON()).match(/effect-\w+/g) ?? [];
  try {
    await render(95, true);
    expect(finishes).toHaveLength(0);
    await render(61);
    expect(effects()).toEqual(["effect-rain"]);
    await render(61, true);
    expect(effects()).toEqual(["effect-rain"]);
    await render(61);
    expect(finishes).toHaveLength(1);
    await act(async () => finishes[0]());
    await render(95, true);
    await render(61);
    mockDay = "2026-12-18";
    await render(63);
    mockFocused = false;
    await render(63);
    mockFocused = true;
    await render(63);
    expect(effects()).toEqual([]);
    expect(finishes).toHaveLength(1);
    for (const [code, day, effect] of [
      [73,true,"snow"], [3,true,"cloud"], [2,true,"partly"], [95,true,"storm"],
      [0,true,"clear"], [45,true,"fog"], [0,false,"night"], [2,false,"partlyNight"],
      [0,true,"clear"], [53,true,"drizzle"], [61,true,"rain"],
    ] as const) {
      const count = finishes.length;
      await render(code, false, day);
      expect(effects()).toEqual(["effect-" + effect]);
      expect(finishes).toHaveLength(count + 1);
      await act(async () => finishes[count]());
      await render(code, true, day);
      await render(code, false, day);
      expect(effects()).toEqual([]);
      expect(finishes).toHaveLength(count + 1);
    }
  } finally {
    await act(async () => root.unmount());
    jest.restoreAllMocks();
    jest.useRealTimers();
  }
});