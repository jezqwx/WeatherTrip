import { act } from "react";
import { AccessibilityInfo, Animated } from "react-native";
import { createRoot } from "test-renderer";
import { fallPath, WeatherMotion } from "../components/weather/WeatherMotion";
import { weatherMood, moods, type Mood } from "../theme/weatherMood";

test.each([
  [0, true, "clear"], [0, false, "night"], [3, false, "cloud"], [2, true, "cloud"],
  [45, true, "fog"], [48, false, "fog"], [61, false, "rain"], [82, true, "rain"],
  [71, true, "snow"], [86, false, "snow"], [95, true, "storm"], [99, false, "storm"],
] as const)("code %i day %s uses %s", (code, isDay, kind) => {
  expect(weatherMood({ code, isDay })).toBe(kind);
});

test("no forecast keeps the brand accent", () => {
  expect(moods[weatherMood()].primary).toBe("#FF6D29");
});

test("falling particles wrap outside the viewport with increasing keyframes", () => {
  for (const distance of [0.14, 0.47, 1.6, 2.75, 3.81]) {
    for (let i = 0; i < 100; i++) {
      const { inputRange, outputRange } = fallPath(i / 100, distance, 900);
      expect(inputRange.every((x, n) => n === 0 || x > inputRange[n - 1])).toBe(true);
      expect(outputRange.every(y => y >= 0 && y <= 900)).toBe(true);
      expect(outputRange.length).toBe(inputRange.length);
    }
  }
});

describe("one short pulse for the whole app", () => {
  let root: ReturnType<typeof createRoot>;
  const stop = jest.fn();
  const start = jest.fn();
  const render = (city: string, mood: Mood) =>
    act(async () => { root.render(<WeatherMotion city={city} mood={mood}><></></WeatherMotion>); });
  const frame = () => act(async () => { jest.advanceTimersByTime(25); });

  beforeEach(() => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    jest.useFakeTimers();
    jest.clearAllMocks();
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
    jest.spyOn(Animated, "timing").mockReturnValue({ start, stop, reset: jest.fn() });
    root = createRoot();
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  test("no restart for the same conditions, cancel on city or mood change", async () => {
    await render("A", "rain");
    await frame();
    expect(Animated.timing).toHaveBeenCalledWith(expect.anything(),
      expect.objectContaining({ duration: 2600, useNativeDriver: true }));
    await render("A", "rain");
    await frame();
    expect(start).toHaveBeenCalledTimes(1);
    await render("B", "rain");
    expect(stop).toHaveBeenCalledTimes(1);
    await frame();
    await render("B", "snow");
    await frame();
    expect(start).toHaveBeenCalledTimes(3);
    expect(stop).toHaveBeenCalledTimes(2);
  });

  test("reduce motion blocks the effect", async () => {
    jest.mocked(AccessibilityInfo.isReduceMotionEnabled).mockResolvedValue(true);
    await render("A", "night");
    await frame();
    expect(start).not.toHaveBeenCalled();
  });

  test("no placeholder animation, cancel obsolete frame before it starts", async () => {
    await render("A", "ambient");
    await frame();
    expect(start).not.toHaveBeenCalled();
    await render("A", "storm");
    await render("B", "clear");
    await frame();
    expect(start).toHaveBeenCalledTimes(1);
  });
});
