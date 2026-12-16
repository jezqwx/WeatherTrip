import db from "@react-native-async-storage/async-storage";
import { cityId, hydrate, user } from "../services/storage";
import { empty, progress } from "../services/workspace";
import { cache, city, isTripType, local, recommendationId } from "../types/local";
import type { Item, Local, Trip } from "../types/local";

jest.mock("@react-native-async-storage/async-storage", () =>
  jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

const place = { name: "Almaty", latitude: 43, longitude: 76 };
const extended = {
  ...place, country: "Kazakhstan", countryCode: "KZ", admin1: "Almaty",
  timezone: "Asia/Almaty", geocodingId: 123,
};
const manual: Item = { id: "1", name: "Book", packed: true, source: "manual" };
const trip: Trip = {
  id: "trip", city: place, start: "2026-12-16", end: "2026-12-17",
  parameters: {}, items: [manual],
};
const legacy: Local = { ...empty, trips: [trip] };
const reasons = {
  minTemperature: -4, maxTemperature: 3, durationDays: 2,
  precipitationProbability: 100, precipitationSum: 0, windSpeedMax: 0,
  tripType: "city", date: trip.start,
} as const;
const meta = {
  ruleId: "rain", itemKey: "coat", nameKey: "items.coat",
  reasonKey: "reasons.rain", reasonParams: reasons, nameEdited: true,
};
const coat: Item = {
  id: recommendationId(meta.ruleId, meta.itemKey), name: "My coat",
  source: "recommended", quantity: 3, packed: true, recommendation: meta,
};
function withItem(item: unknown) {
  return { ...legacy, trips: [{ ...trip, items: [item] }] };
}

// Keep the v1 fixture deliberately small, including repeated days and temp != max.
const reading = { time: trip.start, temp: 1, code: 2 };
const day = { ...reading, min: 0, max: 2 };
const forecast = {
  current: reading, hourly: [reading], daily: Array.from({ length: 7 }, () => day),
};
function validForecast(data: unknown) {
  return cache({ city: place, updated: 123, data });
}

test("legacy and enriched cities share the v1 key", () => {
  expect(city(place)).toBe(true);
  expect(city(extended)).toBe(true);
  expect(cityId(extended)).toBe(cityId(place));
});
test.each([
  { country: null }, { countryCode: " " }, { admin1: 42 },
  { timezone: "" }, { geocodingId: 0 }, { geocodingId: 1.5 },
])("rejects invalid city metadata %j", (patch) => {
  expect(city({ ...place, ...patch })).toBe(false);
});

test("legacy forecast needs no new measurements", () => {
  expect(validForecast(forecast)).toBe(true);
  expect(reading).not.toHaveProperty("humidity");
});
test("accepts extended forecast including zero and both percentage limits", () => {
  const current = {
    ...reading, temp: 0, feelsLike: 0, humidity: 0, windSpeed: 0,
    precipitation: 0, precipitationProbability: 100,
  };
  const daily = forecast.daily.map((d) => ({
    ...d, temp: d.max, precipitationSum: 0, precipitationProbabilityMax: 100,
    windSpeedMax: 0, feelsLikeMin: -2, feelsLikeMax: 0,
  }));
  expect(validForecast({
    timezone: extended.timezone, current, daily,
    hourly: [{ ...current, humidity: 100, precipitationProbability: 0 }],
  })).toBe(true);
});
test.each([
  { temp: null }, { temp: NaN }, { feelsLike: Infinity }, { humidity: -1 },
  { humidity: 101 }, { humidity: null }, { humidity: "0" }, { windSpeed: -1 },
  { windSpeed: Infinity }, { precipitation: -1 }, { precipitation: NaN },
  { precipitationProbability: -1 }, { precipitationProbability: 101 },
])("rejects invalid current and hourly measurements %#", (patch) => {
  const bad = { ...reading, ...patch };
  expect(validForecast({ ...forecast, current: bad })).toBe(false);
  expect(validForecast({ ...forecast, hourly: [bad] })).toBe(false);
});
test.each([
  { precipitationSum: -1 }, { precipitationProbabilityMax: 101 },
  { windSpeedMax: -1 }, { feelsLikeMin: NaN }, { feelsLikeMax: Infinity },
  { feelsLikeMin: 2, feelsLikeMax: 1 },
])("rejects invalid daily aggregates %#", (patch) => {
  const daily = [{ ...day, ...patch }, ...forecast.daily.slice(1)];
  expect(validForecast({ ...forecast, daily })).toBe(false);
});
test.each([" ", null, 42])("rejects invalid forecast timezone %p", (timezone) => {
  expect(validForecast({ ...forecast, timezone })).toBe(false);
});

test("reads old trips with empty parameters, notes and both item sources", () => {
  expect(local(legacy)).toBe(true);
  expect(local(withItem({ ...manual, source: "recommended" }))).toBe(true);
  expect(local({ ...legacy, trips: [{ ...trip, parameters: { notes: "Walk" } }] })).toBe(true);
});
test("unknown legacy trip type is readable but unsuitable for new rules", () => {
  const parameters = { tripType: "winter" };
  expect(local({ ...legacy, trips: [{ ...trip, parameters }] })).toBe(true);
  expect(isTripType(parameters.tripType)).toBe(false);
  for (const value of ["city", "beach", "business", "hiking", "other"]) {
    expect(isTripType(value)).toBe(true);
  }
});
test("quantity does not change the number of checklist positions", () => {
  expect(local(withItem({ ...manual, quantity: 1 }))).toBe(true);
  expect(local(withItem(coat))).toBe(true);
  expect(progress([coat, { ...manual, packed: false }])).toEqual({
    count: 1, total: 2, percent: 50,
  });
});
test.each([0, -1, 1.5, 2 ** 53, null, NaN, Infinity, "1"])(
  "rejects invalid quantity %p", (quantity) => {
    expect(local(withItem({ ...manual, quantity }))).toBe(false);
  },
);
test.each([
  { ruleId: "" }, { itemKey: " " }, { nameKey: null }, { reasonKey: 1 },
  { reasonParams: null }, { reasonParams: [] }, { nameEdited: "true" },
])("rejects invalid recommendation metadata %#", (patch) => {
  expect(local(withItem({ ...coat, recommendation: { ...meta, ...patch } }))).toBe(false);
});
test.each([
  { durationDays: 0 }, { durationDays: 1.5 }, { durationDays: 2 ** 53 },
  { date: "2026-02-29" }, { tripType: "winter" }, { precipitationProbability: 101 },
  { precipitationSum: -1 }, { windSpeedMax: -1 }, { minTemperature: NaN },
  { maxTemperature: Infinity }, { minTemperature: 10, maxTemperature: 5 },
])("rejects invalid reason parameters %#", (patch) => {
  const recommendation = { ...meta, reasonParams: { ...reasons, ...patch } };
  expect(local(withItem({ ...coat, recommendation }))).toBe(false);
});
test("recommendation IDs are stable and distinguish items and escaped separators", () => {
  expect(recommendationId("rain", "coat")).toBe(coat.id);
  expect(recommendationId("rain", "coat")).toBe("recommended:rain:coat");
  expect(recommendationId("a:b", "c")).not.toBe(recommendationId("a", "b:c"));
  const keys = ["rain", "coat", "rain:coat", "coat:rain", "rain%3Acoat", "☂"];
  const ids = keys.flatMap((rule) => keys.map((key) => recommendationId(rule, key)));
  expect(new Set(ids).size).toBe(keys.length ** 2);
  expect(local({ ...legacy, trips: [{ ...trip, items: [coat, coat] }] })).toBe(false);
});

test("v1 storage restores old items, edited name, quantity, reasons and packed flags", async () => {
  await db.clear();
  await user.write(legacy);
  expect(await user.read()).toStrictEqual(legacy);
  const next: Local = { ...legacy, trips: [{ ...trip, items: [manual, coat] }] };
  await user.write(next);
  let state = empty;
  const onError = jest.fn();
  const bridge = await hydrate(
    { getState: () => state, subscribe: () => () => {} },
    (value) => value,
    (saved) => { state = saved; },
    onError,
  );
  bridge?.stop();
  expect(onError).not.toHaveBeenCalled();
  expect(state).toStrictEqual(next);
});
