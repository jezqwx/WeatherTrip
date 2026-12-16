import db from "@react-native-async-storage/async-storage";
import { user } from "../services/storage";
import { empty } from "../services/workspace";
import { initializePersistence } from "../store/persistence";
import {
  selectAutoLocation, selectFavorites, selectHistory, selectLocal,
  selectSelectedCity, selectSettings, selectTripById, selectTripItems,
  selectTripProgress, selectTrips,
} from "../store/selectors";
import { applyLocal } from "../store/slices/tripSlice";
import { createAppStore } from "../store/store";
import { createWorkspaceActions } from "../store/workspaceAdapter";
import { recommendationId, type Item, type Trip } from "../types/local";

jest.mock("@react-native-async-storage/async-storage", () =>
  jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

const city = { name: "Алматы", latitude: 43, longitude: 76, timezone: "Asia/Almaty" };
const trip: Trip = {
  id: "t1", city, start: "2026-12-16", end: "2026-12-17",
  parameters: { notes: "Центр", tripType: "city" }, items: [],
};
const coat: Item = {
  id: recommendationId("rain", "coat"), name: "Мой плащ", packed: false,
  source: "recommended", quantity: 2,
  recommendation: {
    ruleId: "rain", itemKey: "coat", nameKey: "items.coat",
    reasonKey: "reasons.rain", reasonParams: { durationDays: 2 }, nameEdited: true,
  },
};
const saved = {
  ...empty, selected: city, autoLocation: true, favorites: [city],
  trips: [{ ...trip, items: [{ ...coat, packed: true }] }],
};

function setup() {
  const store = createAppStore();
  return { store, actions: createWorkspaceActions(store), state: store.getState };
}

beforeEach(async () => {
  await db.clear();
});
afterEach(() => {
  jest.restoreAllMocks();
});

test("empty store and missing trip have stable defaults", () => {
  const { state } = setup();
  expect(selectLocal(state())).toStrictEqual(empty);
  expect(selectLocal(state())).toBe(selectLocal(state()));
  expect(selectSelectedCity(state())).toBeNull();
  expect(selectAutoLocation(state())).toBe(false);
  expect(selectTripById(state(), "missing")).toBeUndefined();
  expect(selectTripItems(state(), "missing")).toEqual([]);
  expect(selectTripProgress(state(), "missing")).toEqual({ count: 0, total: 0, percent: 0 });
});

test("stores and their adapters are independent", () => {
  const a = setup();
  const b = setup();
  a.actions.favorites.toggle(city);
  expect(selectFavorites(a.state())).toEqual([city]);
  expect(selectFavorites(b.state())).toEqual([]);
});

test("manual history deduplicates coordinates and GPS skips history", () => {
  const { actions, state } = setup();
  actions.home.select(city, true);
  expect(selectAutoLocation(state())).toBe(true);
  expect(selectHistory(state())).toEqual([]);
  actions.search.choose(city);
  const renamed = { ...city, name: "Almaty" };
  actions.search.choose(renamed);
  expect(selectSelectedCity(state())).toEqual(renamed);
  expect(selectHistory(state())).toEqual([renamed]);
  expect(selectAutoLocation(state())).toBe(false);
  actions.search.clear();
  expect(selectHistory(state())).toEqual([]);
});

test("favorites toggle by coordinates without changing selected city reference", () => {
  const { actions, state } = setup();
  actions.home.select(city);
  const selected = selectSelectedCity(state());
  actions.favorites.toggle(city);
  expect(selectFavorites(state())).toEqual([city]);
  actions.favorites.toggle({ ...city, name: "Almaty" });
  expect(selectFavorites(state())).toEqual([]);
  expect(selectSelectedCity(state())).toBe(selected);
});

test("editing a trip keeps latest items and unrelated parameters", () => {
  const { actions, state } = setup();
  actions.planner.save(trip);
  actions.checklist.put(trip.id, coat);
  actions.checklist.toggle(trip.id, coat.id);
  actions.planner.edit(trip.id, { end: "2026-12-18", parameters: { notes: "Парк" } });
  expect(selectTrips(state())).toHaveLength(1);
  expect(selectTripById(state(), trip.id)).toEqual({
    ...trip, end: "2026-12-18", parameters: { notes: "Парк", tripType: "city" },
    items: [{ ...coat, packed: true }],
  });
});

test("deleting a trip preserves others and stale edits cannot recreate it", () => {
  const { actions, state } = setup();
  actions.planner.save(trip);
  actions.planner.save({ ...trip, id: "t2" });
  actions.planner.remove("t2");
  expect(() => actions.planner.edit("t2", { city })).toThrow("Поездка не найдена");
  expect(selectTrips(state())).toEqual([trip]);
});

test("invalid dates are rejected before Redux changes", () => {
  const { actions, state } = setup();
  actions.planner.save(trip);
  const before = state();
  expect(() => actions.planner.edit(trip.id, { end: "2026-02-29" })).toThrow();
  expect(state()).toBe(before);
});

test("adding, renaming, packing and removing items recomputes progress", () => {
  const { actions, state } = setup();
  actions.planner.save(trip);
  actions.checklist.put(trip.id, coat);
  actions.checklist.put(trip.id, { ...coat, name: "Плащ" });
  expect(selectTripItems(state(), trip.id)).toEqual([{ ...coat, name: "Плащ" }]);
  actions.checklist.put(trip.id, { id: "book", name: "Книга", packed: false, source: "manual" });
  actions.checklist.toggle(trip.id, coat.id);
  const result = selectTripProgress(state(), trip.id);
  expect(result).toEqual({ count: 1, total: 2, percent: 50 });
  actions.settings.change({ units: "F" });
  expect(selectTripProgress(state(), trip.id)).toBe(result);
  expect(selectSettings(state())).toEqual({ theme: "dark", units: "F" });
  actions.checklist.remove(trip.id, "book");
  expect(selectTripProgress(state(), trip.id).percent).toBe(100);
});

test("restore finishes before autosave and unrelated actions cause no writes", async () => {
  await user.write(saved);
  const { store, state } = setup();
  const writes = jest.spyOn(user, "write");
  const error = jest.fn();
  const pending = initializePersistence(store, error);
  expect(writes).not.toHaveBeenCalled();
  const bridge = await pending;
  expect(bridge).not.toBeNull();
  expect(selectLocal(state())).toStrictEqual(saved);
  store.dispatch({ type: "request/pending" });
  await bridge?.flush();
  bridge?.stop();
  expect(writes).not.toHaveBeenCalled();
  expect(error).not.toHaveBeenCalled();
});

test("only Local fields persist, even if a payload has transient fields", async () => {
  const { store } = setup();
  const bridge = await initializePersistence(store, jest.fn());
  const payload = { ...saved, loading: true, error: "temporary" };
  store.dispatch(applyLocal(payload));
  await bridge?.flush();
  bridge?.stop();
  expect(await user.read()).toStrictEqual(saved);
});

test("extended models survive restart and stopped subscriptions no longer write", async () => {
  const { store, actions, state } = setup();
  const error = jest.fn();
  const status = jest.fn();
  const bridge = await initializePersistence(store, error, status);
  actions.home.select(city, true);
  actions.planner.save(trip);
  actions.checklist.put(trip.id, coat);
  actions.checklist.toggle(trip.id, coat.id);
  actions.favorites.toggle(city);
  await bridge?.flush();
  expect(status).toHaveBeenLastCalledWith("saved");
  expect(selectLocal(state())).toStrictEqual(saved);
  bridge?.stop();
  actions.planner.remove(trip.id);
  await bridge?.flush();
  const other = setup();
  const restored = await initializePersistence(other.store, error);
  restored?.stop();
  expect(selectLocal(other.state())).toStrictEqual(saved);
  expect(error).not.toHaveBeenCalled();
});

test("read failure blocks autosave until successful reinitialization", async () => {
  await user.write(saved);
  const { store, actions, state } = setup();
  const error = jest.fn();
  jest.mocked(db.getItem).mockRejectedValueOnce(Error("read"));
  const writes = jest.spyOn(user, "write");
  expect(await initializePersistence(store, error)).toBeNull();
  expect(error).toHaveBeenCalledTimes(1);
  actions.settings.change({ units: "F" });
  await Promise.resolve();
  expect(writes).not.toHaveBeenCalled();
  const bridge = await initializePersistence(store, error);
  bridge?.stop();
  expect(selectLocal(state())).toStrictEqual(saved);
});

test("retry writes the latest state after a disk error", async () => {
  const { store, actions, state } = setup();
  const error = jest.fn();
  const bridge = await initializePersistence(store, error);
  jest.mocked(db.setItem).mockRejectedValueOnce(Error("write"));
  actions.favorites.toggle(city);
  await bridge?.flush();
  expect(error).toHaveBeenCalledTimes(1);
  bridge?.retry();
  await bridge?.flush();
  bridge?.stop();
  expect(await user.read()).toStrictEqual(selectLocal(state()));
});
