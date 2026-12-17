import { screens } from "../services/workspace";
import type { City, Item, Trip } from "../types/local";
import { tripDetails } from "../utils/tripDates";
import { load, type Loader } from "../services/offline";
import { fetchForecast } from "../services/weather/forecastApi";
import { generatePacking } from "../services/packing/generator";
import { checkName, mergeRecommendations, withQuantity } from "../services/packing/mergeRecommendations";
import { clearSearch } from "./slices/searchSlice";
import { selectLocal, selectTripById } from "./selectors";
import { applyLocal } from "./slices/tripSlice";
import { store, type AppStore } from "./store";

export function createWorkspaceActions(target: AppStore, loader: Loader = fetchForecast) {
  const actions = screens(
    () => selectLocal(target.getState()),
    (next) => target.dispatch(applyLocal(next)),
  );

  const pending = new Map<string, symbol>();
  function getTrip(id: string) {
    const current = selectTripById(target.getState(), id);
    if (!current) throw Error("Поездка не найдена");
    return current;
  }

  function save(trip: Trip) {
    tripDetails(trip);
    actions.planner.save(trip);
    pending.delete(trip.id);
  }

  function remove(id: string) {
    pending.delete(id);
    actions.planner.remove(id);
  }

  // A trip form can be older than the latest checklist edits.
  function edit(id: string, changes: Partial<Omit<Trip, "id" | "items">>) {
    const current = getTrip(id);
    save({
      ...current,
      ...changes,
      id,
      items: current.items,
      parameters: { ...current.parameters, ...changes.parameters },
    });
  }

  function put(id: string, item: Item) {
    const items = getTrip(id).items;
    const old = items.find(i => i.id === item.id);
    if (!old || old.name !== item.name) checkName(items, item);
    actions.checklist.put(id, item);
  }

  function editItem(id: string, key: string, changes: { name?: string; quantity?: number }) {
    const item = getTrip(id).items.find((entry) => entry.id === key);
    if (!item) throw Error("Item not found");
    const next: Item = changes.quantity === undefined ? { ...item } : withQuantity(item, changes.quantity);
    if (changes.quantity !== undefined) {
      if (next.recommendation) {
        next.recommendation = { ...next.recommendation, quantityEdited: true };
      }
    }
    if (changes.name !== undefined) {
      next.name = changes.name.trim();
      if (next.recommendation && next.name !== item.name) {
        next.recommendation = { ...next.recommendation, nameEdited: true };
      }
    }
    put(id, next);
  }

  // A preview is transient: neither the request nor its callback enters Redux.
  async function preview(id: string, online: boolean) {
    const original = getTrip(id);
    tripDetails(original);
    const token = Symbol();
    pending.set(id, token);
    function latest() {
      const trip = getTrip(id);
      if (pending.get(id) !== token || trip.city !== original.city ||
          trip.parameters !== original.parameters || trip.start !== original.start ||
          trip.end !== original.end) throw Error("Outdated packing preview");
      return trip;
    }
    const report = await load(original.city, online, loader);
    latest();
    const result = generatePacking(original, report, Date.now());
    function apply(
      acceptedIds: readonly string[], confirmedQuantities: readonly string[] = [],
      drafts: readonly Item[] = [], changes: ReadonlyMap<string, number> = new Map(),
    ) {
      const trip = latest();
      const items = mergeRecommendations(
        trip.items, result.suggestions, acceptedIds, original.items, confirmedQuantities,
      );
      for (const draft of drafts) {
        if (draft.source !== "manual" || draft.packed || draft.recommendation ||
            items.some(i => i.id === draft.id)) throw Error("Invalid draft");
        checkName(items, draft);
        items.push(draft);
      }
      for (const [key, quantity] of changes) {
        const index = items.findIndex(i => i.id === key);
        const old = original.items.find(i => i.id === key);
        const current = trip.items.find(i => i.id === key);
        if (index < 0 || current !== old) throw Error("Outdated packing preview");
        const revised = withQuantity(items[index], quantity);
        if (revised.recommendation) {
          revised.recommendation = { ...revised.recommendation, quantityEdited: true };
        }
        items[index] = revised;
      }
      save({ ...trip, items });
    }
    return { ...result, apply };
  }

  // Pass useWeather.manual for the home screen so late GPS results are ignored.
  function confirmCity(place: City, destination: "trip" | { manual: (city: City) => void }) {
    if (destination !== "trip") destination.manual(place);
    target.dispatch(clearSearch());
    return place;
  }

  return {
    ...actions,
    search: { ...actions.search, confirmCity },
    planner: { save, remove, edit, preview },
    checklist: { ...actions.checklist, put, edit: editItem },
  };
}

export const workspaceActions = createWorkspaceActions(store);
