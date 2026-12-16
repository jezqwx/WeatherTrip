import { screens } from "../services/workspace";
import type { City, Trip } from "../types/local";
import { clearSearch } from "./slices/searchSlice";
import { selectLocal, selectTripById } from "./selectors";
import { applyLocal } from "./slices/tripSlice";
import { store, type AppStore } from "./store";

export function createWorkspaceActions(target: AppStore) {
  const actions = screens(
    () => selectLocal(target.getState()),
    (next) => target.dispatch(applyLocal(next)),
  );

  // A trip form can be older than the latest checklist edits.
  function edit(id: string, changes: Partial<Omit<Trip, "id" | "items">>) {
    const current = selectTripById(target.getState(), id);
    if (!current) throw Error("Поездка не найдена");
    actions.planner.save({
      ...current,
      ...changes,
      id,
      items: current.items,
      parameters: { ...current.parameters, ...changes.parameters },
    });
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
    planner: { ...actions.planner, edit },
  };
}

export const workspaceActions = createWorkspaceActions(store);
