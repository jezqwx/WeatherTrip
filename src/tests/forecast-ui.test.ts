import {
  cityClock,
  cityTitle,
  condition,
  dayTitle,
  degrees,
  rangeBar,
  sky,
} from "../components/qa/forecast";

test("day labels follow the forecast city across New Year", () => {
  const now = cityClock(
    { time: "2026-12-31T23:45", temp: 0, code: 0 },
    0,
    30 * 60000,
  );
  expect(now).toBe("2027-01-01T00:15");
  expect(dayTitle("2026-12-31", now)).toBe("Чт");
  expect(dayTitle("2027-01-01", now)).toBe("Сегодня");
  expect(dayTitle("2027-01-02", now)).toBe("Завтра");
});
test("temperature rails preserve a shared range including flat days", () => {
  expect(rangeBar(-10, -5, -15, 5)).toEqual({ start: 0.25, size: 0.25 });
  const edge = rangeBar(5, 5, -15, 5);
  expect(edge.start + edge.size).toBeCloseTo(1);
  expect(rangeBar(0, 0, 0, 0).size).toBeGreaterThan(0);
});
test("temperature labels and sky groups use source values", () => {
  expect(degrees(-40, "F")).toBe("-40°");
  expect(degrees(0, "F")).toBe("32°");
  expect(condition(45)).toBe("Туман");
  expect(sky(85)).toBe("snow");
  expect(sky(95)).toBe("storm");
  expect(condition(999)).toBe("Нет описания");
});
test("coordinate fallback is never used as the city title", () => {
  const c = { latitude: 43, longitude: 76 };
  expect(cityTitle({ ...c, name: "43.000, 76.000" })).toBe("Моя геопозиция");
  expect(cityTitle({ ...c, name: "Алматы, Казахстан" })).toBe("Алматы");
});
