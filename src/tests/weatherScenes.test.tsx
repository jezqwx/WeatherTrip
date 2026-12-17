import { act } from "react";
import { AccessibilityInfo, Animated } from "react-native";
import { createRoot } from "test-renderer";
import { weatherVisual, moodFor, MoodContext, type Visual } from "../theme/weatherMood";
import { WeatherEffect, WeatherMotion } from "../components/weather/WeatherMotion";
import WeatherBackground from "../components/weather/WeatherBackground";
import { Mode } from "../components/qa/Glass";

test.each([
  ["clear", [0]], ["partly", [1, 2]], ["cloud", [3]], ["fog", [45, 48]],
  ["drizzle", [51, 53, 55, 56, 57]], ["rain", [61, 63, 65, 66, 67, 80, 81, 82]],
  ["snow", [71, 73, 75, 77, 85, 86]], ["storm", [95, 96, 99]], ["ambient", [50, 94, 98, 100]],
] as const)("day and night WMO groups %s", (visual, codes) => {
  for (const code of codes) {
    expect(weatherVisual({ code, isDay: true })).toBe(visual);
    expect(weatherVisual({ code, isDay: false })).toBe(code === 0 ? "night" : code < 3 ? "partlyNight" : visual);
  }
});

test("mounted layers follow quick changes, late completions, theme and accessibility", async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  jest.useFakeTimers();
  const root = createRoot();
  const callbacks: (() => void)[] = [];
  let reduce: (value: boolean) => void = () => { throw Error("missing listener"); };
  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
  jest.spyOn(AccessibilityInfo, "addEventListener").mockImplementation((event, fn) => {
    if (event === "reduceMotionChanged") reduce = fn;
    return { remove: jest.fn() };
  });
  jest.spyOn(Animated, "timing").mockImplementation(() => ({
    start: done => { callbacks.push(() => done?.({ finished: true })); },
    stop: jest.fn(), reset: jest.fn(),
  }));
  const tree = () => JSON.stringify(root.container.toJSON());
  // react-native-svg encodes stops as signed ARGB integers.
  const center = () => {
    const match = tree().match(/"gradient":\[0,(-?\d+)/);
    if (!match) throw Error("Missing gradient");
    return Number(match[1]) & 0xffffff;
  };
  const render = async (visual: Visual, city = "A", dark = true) => {
    const mood = moodFor(visual);
    await act(async () => root.render(<Mode.Provider value={dark}><MoodContext.Provider value={mood}>
      <WeatherMotion city={city} mood={mood} visual={visual}><WeatherBackground/><WeatherEffect preview/></WeatherMotion>
    </MoodContext.Provider></Mode.Provider>));
    await act(async () => { jest.advanceTimersByTime(25); });
    expect(tree().match(/effect-\w+/g)).toEqual(["effect-" + visual]);
  };
  try {
    await render("storm");
    expect(center()).toBe(0x624185);
    await render("clear");
    await act(async () => callbacks[0]());
    expect(tree()).toContain("effect-clear");
    expect(center()).toBe(0xffab58);
    await render("partly");
    await render("cloud");
    await render("fog");
    await render("drizzle");
    await render("rain");
    await render("snow", "B");
    await render("night", "C");
    await render("clear", "D");
    await render("clear", "D", false);
    expect(callbacks).toHaveLength(10);
    await act(async () => callbacks[9]());
    expect(tree()).not.toContain("effect-");
    expect(center()).toBe(0xffbd82);
    await render("rain", "E");
    await act(async () => reduce(true));
    expect(tree()).not.toContain("effect-");
    await act(async () => reduce(false));
    expect(tree()).toContain("effect-rain");
  } finally {
    await act(async () => root.unmount());
    jest.restoreAllMocks();
    jest.useRealTimers();
  }
});
