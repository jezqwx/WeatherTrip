import db from "@react-native-async-storage/async-storage";
import { generatePacking } from "../services/packing/generator";
import { mergeRecommendations } from "../services/packing/mergeRecommendations";
import type { Loader, Report } from "../services/offline";
import { user } from "../services/storage";
import { empty } from "../services/workspace";
import { createAppStore } from "../store/store";
import { createWorkspaceActions } from "../store/workspaceAdapter";
import { initializePersistence } from "../store/persistence";
import { selectTripProgress } from "../store/selectors";
import { searchChanged } from "../store/slices/searchSlice";
import { local, type DailyReading, type Forecast, type Item, type Trip } from "../types/local";
import { tripDuration } from "../utils/tripDates";

jest.mock("@react-native-async-storage/async-storage", () =>
  jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);
jest.mock("@react-native-community/netinfo", () => ({}));
jest.mock("expo-location", () => ({}));

const city = { name: "London", latitude: 51.5, longitude: -0.12 };
const home = { name: "Алматы", latitude: 43, longitude: 76 };
const trip: Trip = {
  id: "t", city, start: "2026-12-16", end: "2026-12-18",
  parameters: { tripType: "city" }, items: [],
};
const manual: Item = { id: "m", name: "Книга", source: "manual", packed: true };
const now = Date.UTC(2026, 11, 16);
const none: Report = { source: "empty", value: null };
function forecast(patch: Partial<DailyReading> = {}): Forecast {
  const current = { time: trip.start, code: 1, temp: 20 };
  return {
    current, hourly: [current],
    daily: Array.from({ length: 7 }, (_, i) => ({
      ...current, time: "2026-12-" + (16 + i), min: 16, max: 20, ...patch,
    })),
  };
}
function report(data = forecast()): Report {
  return { source: "api", value: { city, data, updated: now } };
}
function keys(items: Item[]) {
  return items.map((item) => item.recommendation?.itemKey);
}
function find(items: Item[], key: string) {
  const item = items.find((i) => i.recommendation?.itemKey === key);
  if (!item) throw Error("Missing " + key);
  return item;
}
function setup(loader?: Loader) {
  const store = createAppStore();
  const actions = createWorkspaceActions(store, loader);
  actions.planner.save(trip);
  return { store, ...actions, items: () => store.getState().trip.trips[0].items };
}

beforeEach(async () => {
  await db.clear();
  jest.spyOn(globalThis, "fetch").mockRejectedValue(Error("Unexpected network"));
});
afterEach(() => { jest.restoreAllMocks(); });

test.each([
  ["2026-12-16", "2026-12-16", 1], ["2026-12-16", "2026-12-18", 3],
  ["2026-12-31", "2027-01-02", 3], ["2028-02-28", "2028-03-01", 3],
  ["2026-03-28", "2026-03-30", 3], ["2026-10-24", "2026-10-26", 3],
] as const)("inclusive calendar days %s to %s", (start, end, days) => {
  expect(tripDuration(start, end)).toBe(days);
});
test.each([
  { start: "2026-02-29" }, { end: "bad" }, { end: "2026-12-15" },
  { city: { ...city, latitude: 95 } }, { parameters: { tripType: "winter" } },
])("invalid plans cannot be saved or generated %#", (patch) => {
  const invalid = { ...trip, ...patch };
  expect(() => setup().planner.save(invalid)).toThrow();
  expect(() => generatePacking(invalid, none, now)).toThrow();
});
test("legacy trip remains readable even without a supported type", () => {
  expect(local({ ...empty, trips: [{ ...trip, parameters: { tripType: "legacy" } }] })).toBe(true);
});

test.each([
  ["city", "walkingShoes"], ["business", "businessWear"], ["beach", "swimwear"],
  ["hiking", "hikingBoots"], ["other", "personal"],
])("%s still has a useful list offline", (tripType, key) => {
  const plan = { ...trip, parameters: { tripType } };
  const { suggestions, analysis } = generatePacking(plan, none, now);
  expect(analysis.coverage).toBe("unavailable");
  expect(keys(suggestions)).toEqual(expect.arrayContaining([key, "charger", "documents", "hygiene"]));
  expect(find(suggestions, "socks").quantity).toBe(3);
  expect(find(suggestions, "underwear").quantity).toBe(3);
  expect(find(suggestions, "shirts").quantity).toBe(2);
  expect(find(suggestions, "charger").quantity).toBe(1);
  expect(local({ ...empty, trips: [{ ...plan, items: suggestions }] })).toBe(true);
});

const cases: [Partial<DailyReading>, string, string][] = [
  [{ min: -8, max: -1 }, "coat", "cold"],
  [{ feelsLikeMin: -2 }, "gloves", "coldFeelsLike"],
  [{ min: 12 }, "sweater", "cool"],
  [{ max: 22 }, "lightWear", "warm"],
  [{ max: 31 }, "sunHat", "heat"],
  [{ feelsLikeMax: 30 }, "sunscreen", "heatFeelsLike"],
  [{ code: 61 }, "raincoat", "rainCode"],
  [{ precipitationProbabilityMax: 80 }, "raincoat", "rainChance"],
  [{ precipitationSum: 1 }, "raincoat", "rainAmount"],
  [{ code: 85 }, "snowBoots", "snow"],
  [{ windSpeedMax: 10 }, "windbreaker", "wind"],
  [{ min: 16, max: 28 }, "sweater", "layers"],
];
test.each(cases)("weather %j recommends %s", (patch, key, ruleId) => {
  const { suggestions } = generatePacking(trip, report(forecast(patch)), now);
  const item = find(suggestions, key);
  expect(item.recommendation).toMatchObject({ ruleId, reasonParams: { date: trip.start } });
  expect(item.recommendation?.nameKey).toBe("packing.items." + key);
  expect(item.recommendation?.reasonKey).toBe("packing.reasons." + ruleId);
});

test("snow alone does not trigger rain protection from total precipitation", () => {
  const result = generatePacking(trip, report(forecast({ code: 71, precipitationSum: 5 })), now);
  expect(keys(result.suggestions)).not.toContain("raincoat");
});
test("only trip days count, unknown optional measurements remain unknown", () => {
  const data = forecast();
  data.daily[3] = { ...data.daily[3], code: 71, windSpeedMax: 25, min: -12 };
  const { analysis, suggestions } = generatePacking(trip, report(data), now);
  expect(analysis).toMatchObject({ coverage: "full", coveredDays: 3, isStale: false });
  expect(analysis.days[0].windSpeedMax).toBeUndefined();
  expect(keys(suggestions)).not.toContain("snowBoots");
  expect(keys(suggestions)).not.toContain("windbreaker");
  expect(keys(suggestions)).not.toContain("coat");
});
test("a 14-day trip can have seven stale days and two independent warnings", () => {
  const plan = { ...trip, end: "2026-12-29" };
  const old = { ...report(forecast({ windSpeedMax: 13 })), source: "cache" } as const;
  const result = generatePacking(plan, old, now + 3600000);
  expect(result.analysis).toMatchObject({
    durationDays: 14, coveredDays: 7, coverage: "partial", source: "cache", isStale: true,
    warnings: ["packing.coverage.partial", "packing.coverage.stale"],
  });
  expect(find(result.suggestions, "windbreaker").recommendation?.reasonParams.windSpeedMax).toBe(13);
  expect(find(result.suggestions, "socks").quantity).toBe(14);
});
test("wrong city and out-of-range dates cannot supply weather", () => {
  for (const plan of [{ ...trip, city: home }, { ...trip, start: "2027-01-01", end: "2027-01-02" }]) {
    const result = generatePacking(plan, report(forecast({ code: 71 })), now);
    expect(result.analysis.coverage).toBe("unavailable");
    expect(keys(result.suggestions)).not.toContain("snowBoots");
  }
});
test("beach and heat share a single stable sunscreen position and refresh its reason", () => {
  const plan = { ...trip, parameters: { tripType: "beach" } };
  const first = generatePacking(plan, none, now).suggestions;
  const hot = generatePacking(plan, report(forecast({ max: 34 })), now).suggestions;
  expect(keys(hot).filter((k) => k === "sunscreen")).toHaveLength(1);
  const before = find(first, "sunscreen");
  const merged = mergeRecommendations(first, hot, [], first);
  expect(find(merged, "sunscreen")).toMatchObject({
    id: before.id, recommendation: { ruleId: "heat", reasonParams: { maxTemperature: 34 } },
  });
});

test("preview loads the destination through fetch, not the home city", async () => {
  const { store, home: main, planner } = setup();
  main.select(home, true);
  const before = store.getState().trip;
  jest.mocked(fetch).mockResolvedValueOnce(new Response("busy", { status: 429 }));
  const preview = await planner.preview(trip.id, true);
  expect(fetch).toHaveBeenCalledWith(expect.stringContaining("latitude=51.5&longitude=-0.12"), expect.anything());
  expect(preview.analysis.coverage).toBe("unavailable");
  expect(store.getState().trip).toBe(before);
});
test("regeneration respects edits, progress, deleted positions and offline restore", async () => {
  const { planner, checklist, store, items } = setup(async () => forecast({ precipitationProbabilityMax: 80 }));
  const bridge = await initializePersistence(store, jest.fn());
  const first = await planner.preview(trip.id, true);
  const rain = find(first.suggestions, "raincoat");
  expect(rain.recommendation?.reasonParams.precipitationProbability).toBe(80);
  first.apply(first.suggestions.map((item) => item.id));
  checklist.put(trip.id, manual);
  checklist.edit(trip.id, rain.id, { name: "Плащ", quantity: 3 });
  checklist.toggle(trip.id, rain.id);
  const socks = find(items(), "socks");
  checklist.remove(trip.id, socks.id);
  const again = await planner.preview(trip.id, false);
  expect(again.analysis.source).toBe("cache");
  again.apply([]);
  expect(items()).toContainEqual(manual);
  expect(keys(items())).not.toContain("socks");
  expect(find(items(), "raincoat")).toMatchObject({
    name: "Плащ", packed: true, quantity: 3, recommendation: { nameEdited: true },
  });
  expect(new Set(items().map((i) => i.id)).size).toBe(items().length);
  expect(selectTripProgress(store.getState(), trip.id).count).toBe(2);
  await bridge?.flush();
  bridge?.stop();
  expect((await user.read())?.trips[0].items).toEqual(items());
  const restarted = createAppStore();
  const second = await initializePersistence(restarted, jest.fn());
  second?.stop();
  expect(restarted.getState().trip.trips[0].items).toEqual(items());
  expect(fetch).not.toHaveBeenCalled();
});

test("a packed raincoat survives a dry forecast without a misleading weather reason", async () => {
  const loader = jest.fn<ReturnType<Loader>, Parameters<Loader>>()
    .mockResolvedValueOnce(forecast({ precipitationProbabilityMax: 80 }))
    .mockResolvedValueOnce(forecast());
  const { planner, checklist, items } = setup(loader);
  const first = await planner.preview(trip.id, true);
  const rain = find(first.suggestions, "raincoat");
  first.apply([rain.id]);
  checklist.toggle(trip.id, rain.id);
  const dry = await planner.preview(trip.id, true);
  expect(keys(dry.suggestions)).not.toContain("raincoat");
  expect(items()[0].recommendation?.ruleId).toBe("rainChance");
  dry.apply([]);
  expect(items()[0]).toMatchObject({
    id: rain.id, packed: true, recommendation: { ruleId: "previous", reasonParams: {} },
  });
  expect(items()[0].recommendation?.reasonParams).toEqual({});
});

test("a matching manual name is not duplicated on acceptance", () => {
  const suggestions = generatePacking(trip, none, now).suggestions;
  const charger = find(suggestions, "charger");
  const owned = { ...manual, name: charger.name.toUpperCase() };
  expect(mergeRecommendations([owned], suggestions, [charger.id], [])).toEqual([owned]);
});

test("a completed preview cannot be applied after a destination change", async () => {
  const { planner, items } = setup();
  const preview = await planner.preview(trip.id, false);
  planner.edit(trip.id, { city: home });
  expect(() => preview.apply([preview.suggestions[0].id])).toThrow();
  expect(items()).toEqual([]);
});

function delayed() {
  let finish!: (data: Forecast) => void;
  const pending = new Promise<Forecast>((resolve) => { finish = resolve; });
  return { ...setup(() => pending), finish };
}
test.each(["edit", "remove", "newer"])("invalidates pending generation after %s", async (mode) => {
  const { planner, finish } = delayed();
  const pending = planner.preview(trip.id, true);
  if (mode === "edit") planner.edit(trip.id, { end: "2026-12-20" });
  if (mode === "remove") planner.remove(trip.id);
  if (mode === "newer") await planner.preview(trip.id, false);
  finish(forecast());
  await expect(pending).rejects.toThrow();
});
test("manual changes during the request survive, deleted items stay deleted", async () => {
  const { planner, checklist, finish, items } = delayed();
  const first = await planner.preview(trip.id, false);
  first.apply(first.suggestions.map((item) => item.id));
  const socks = find(items(), "socks");
  const pending = planner.preview(trip.id, true);
  checklist.remove(trip.id, socks.id);
  checklist.put(trip.id, manual);
  finish(forecast());
  const next = await pending;
  next.apply(next.suggestions.map((item) => item.id));
  expect(items()).toContainEqual(manual);
  expect(keys(items())).not.toContain("socks");
  expect(() => next.apply([])).toThrow();
});

async function acceptSocks(planner: ReturnType<typeof setup>["planner"]) {
  const preview = await planner.preview(trip.id, false);
  const socks = find(preview.suggestions, "socks");
  preview.apply([socks.id]);
  return socks;
}

test("extending the trip suggests seven pairs and applies only after preview", async () => {
  const { planner, items } = setup();
  await acceptSocks(planner);
  planner.edit(trip.id, { end: "2026-12-22" });
  const preview = await planner.preview(trip.id, false);
  expect(find(preview.suggestions, "socks").quantity).toBe(7);
  expect(items()[0].quantity).toBe(3);
  preview.apply([]);
  expect(items()[0]).toMatchObject({ quantity: 7, recommendation: { quantityEdited: false } });
});

test.each([3, 5])("manual quantity %i survives persistence even if equal to the formula", async (quantity) => {
  const { store, planner, checklist } = setup();
  const socks = await acceptSocks(planner);
  checklist.edit(trip.id, socks.id, { quantity });
  await user.write(store.getState().trip);
  const restarted = setup();
  const bridge = await initializePersistence(restarted.store, jest.fn());
  bridge?.stop();
  restarted.planner.edit(trip.id, { end: "2026-12-22" });
  const preview = await restarted.planner.preview(trip.id, false);
  preview.apply([], [socks.id]);
  expect(restarted.items()[0]).toMatchObject({ quantity, recommendation: { quantityEdited: true } });
});

test("packed quantity needs confirmation and increasing it reopens the position", async () => {
  const { planner, checklist, items } = setup();
  const socks = await acceptSocks(planner);
  planner.edit(trip.id, { end: "2026-12-22" });
  const preview = await planner.preview(trip.id, false);
  checklist.toggle(trip.id, socks.id);
  preview.apply([socks.id]);
  expect(items()[0]).toMatchObject({ quantity: 3, packed: true });
  const confirmed = await planner.preview(trip.id, false);
  confirmed.apply([], [socks.id]);
  expect(items()[0]).toMatchObject({ quantity: 7, packed: false });
});

test("legacy recommendation retains its unknown quantity origin until confirmed", async () => {
  const { planner, checklist, items } = setup();
  const socks = await acceptSocks(planner);
  if (!socks.recommendation) throw Error("Missing metadata");
  const metadata = { ...socks.recommendation };
  delete metadata.quantityEdited;
  checklist.put(trip.id, { ...socks, quantity: 4, recommendation: metadata });
  planner.edit(trip.id, { end: "2026-12-22" });
  for (let i = 0; i < 2; i++) {
    const preview = await planner.preview(trip.id, false);
    preview.apply([]);
    expect(items()[0].quantity).toBe(4);
    expect(items()[0].recommendation?.quantityEdited).toBeUndefined();
  }
  (await planner.preview(trip.id, false)).apply([], [socks.id]);
  expect(items()[0].quantity).toBe(7);
});

test.each([null, 1, "false"])("rejects invalid quantityEdited %p", (quantityEdited) => {
  const socks = find(generatePacking(trip, none, now).suggestions, "socks");
  const item = { ...socks, recommendation: { ...socks.recommendation, quantityEdited } };
  expect(local({ ...empty, trips: [{ ...trip, items: [item] }] })).toBe(false);
});

test("impossible February dates never count toward coverage or weather rules", () => {
  const plan = { ...trip, start: "2026-02-28", end: "2026-03-01" };
  const data = forecast();
  data.daily[0].time = "2026-02-28T12:00";
  data.daily[1] = { ...data.daily[1], time: "2026-02-29", code: 71 };
  const result = generatePacking(plan, report(data), now);
  expect(result.analysis).toMatchObject({ coveredDays: 1, coverage: "partial" });
  expect(keys(result.suggestions)).not.toContain("snowBoots");
});

test.each(["", "legacy"])("old trip type '%s' can be corrected without losing edits", async (type) => {
  const parameters: Record<string, string> = { notes: "Keep" };
  if (type) parameters.tripType = type;
  const old = { ...trip, parameters, items: [manual] };
  await user.write({ ...empty, trips: [old] });
  const store = createAppStore();
  const bridge = await initializePersistence(store, jest.fn());
  const { planner, checklist } = createWorkspaceActions(store);
  await expect(planner.preview(trip.id, true)).rejects.toMatchObject({
    code: type ? "TRIP_TYPE_INVALID" : "TRIP_TYPE_REQUIRED", field: "parameters.tripType",
  });
  expect(fetch).not.toHaveBeenCalled();
  expect(store.getState().trip.trips[0]).toEqual(old);
  checklist.edit(trip.id, manual.id, { name: "Книга 2" });
  planner.edit(trip.id, { parameters: { tripType: "business" } });
  const preview = await planner.preview(trip.id, false);
  preview.apply([find(preview.suggestions, "businessWear").id]);
  await bridge?.flush();
  bridge?.stop();
  const saved = (await user.read())?.trips[0];
  expect(saved?.parameters).toEqual({ notes: "Keep", tripType: "business" });
  expect(saved?.items).toContainEqual({ ...manual, name: "Книга 2" });
  expect(saved?.items).toHaveLength(2);
});

test("manual edits win while a new forecast is pending", async () => {
  const { planner, checklist, finish, items } = delayed();
  const socks = await acceptSocks(planner);
  planner.edit(trip.id, { end: "2026-12-22" });
  const pending = planner.preview(trip.id, true);
  checklist.edit(trip.id, socks.id, { quantity: 5, name: "Мои носки" });
  finish(forecast());
  (await pending).apply([]);
  expect(items()[0]).toMatchObject({
    quantity: 5, name: "Мои носки", recommendation: { nameEdited: true, quantityEdited: true },
  });
});

test("confirming a trip destination returns the city and clears the search", () => {
  const { search, store } = setup();
  store.dispatch(searchChanged({ query: "London", language: "en" }));
  expect(search.confirmCity(city, "trip")).toBe(city);
  expect(store.getState().search).toMatchObject({ query: "", results: [], status: "idle", requestId: null });
  expect(store.getState().trip.selected).toBeNull();
});

test.each([[2, true], [3, true], [4, false]] as const)(
  "editing packed quantity to %i produces packed=%s", async (quantity, packed) => {
    const { planner, checklist, items } = setup();
    const socks = await acceptSocks(planner);
    checklist.toggle(trip.id, socks.id);
    checklist.edit(trip.id, socks.id, { quantity });
    expect(items()[0]).toMatchObject({ quantity, packed, recommendation: { quantityEdited: true } });
  },
);

test("a confirmed reduction keeps packed progress", async () => {
  const { planner, checklist, items } = setup();
  const socks = await acceptSocks(planner);
  checklist.toggle(trip.id, socks.id);
  planner.edit(trip.id, { end: trip.start });
  (await planner.preview(trip.id, false)).apply([], [socks.id]);
  expect(items()[0]).toMatchObject({ quantity: 1, packed: true });
});

describe("manual preview", () => {
  const draft: Item = { ...manual, packed: false, name: "Travel mug", quantity: 2 };
  test("one update combines chosen rows and manual drafts, restored without network", async () => {
    const { planner, store, items } = setup();
    const bridge = await initializePersistence(store, jest.fn());
    const preview = await planner.preview(trip.id, false);
    const notify = jest.fn();
    const stop = store.subscribe(notify);
    preview.apply([preview.suggestions[0].id], [], [draft]);
    expect(notify).toHaveBeenCalledTimes(1);
    expect(items()).toHaveLength(2);
    expect(items()).toContainEqual(draft);
    stop();
    await bridge?.flush();
    bridge?.stop();
    const restart = setup();
    const next = await initializePersistence(restart.store, jest.fn());
    (await restart.planner.preview(trip.id, false)).apply([]);
    expect(restart.items()).toContainEqual(draft);
    next?.stop();
  });
  test("duplicate draft fails atomically, user can correct and retry", async () => {
    const { planner, items } = setup();
    const p = await planner.preview(trip.id, false);
    expect(() => p.apply([], [], [draft, { ...draft, id: "b", name: " TRAVEL   Mug " }])).toThrow();
    expect(items()).toEqual([]);
    p.apply([], [], [draft]);
    expect(items()).toEqual([draft]);
  });
  test("renaming or inserting a collision cannot overwrite existing items", () => {
    const { checklist, items } = setup();
    checklist.put(trip.id, draft);
    const book = { ...manual, id: "b" };
    checklist.put(trip.id, book);
    expect(() => checklist.edit(trip.id, book.id, { name: "Travel   MUG" })).toThrow();
    expect(() => checklist.put(trip.id, { ...draft, id: "c" })).toThrow();
    expect(items()).toEqual([draft, book]);
  });
  test.each([[1, true], [2, true], [3, false]] as const)("quantity on a packed duplicate becomes %i on confirmation only", async (n, packed) => {
    const { planner, items, checklist } = setup();
    const original = { ...draft, packed: true };
    checklist.put(trip.id, original);
    const p = await planner.preview(trip.id, false);
    const edits = new Map([[draft.id, n]]);
    expect(items()).toEqual([original]);
    p.apply([], [], [], edits);
    expect(items()).toEqual([{ ...original, quantity: n, packed }]);
  });
  test("a conflicting edit cannot be lost", async () => {
    const { planner, items, checklist } = setup();
    checklist.put(trip.id, draft);
    const p = await planner.preview(trip.id, false);
    checklist.edit(trip.id, draft.id, { quantity: 5 });
    expect(() => p.apply([], [], [], new Map([[draft.id, 4]]))).toThrow();
    expect(items()[0].quantity).toBe(5);
  });
});
