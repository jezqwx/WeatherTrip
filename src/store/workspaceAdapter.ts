import { screens } from "../services/workspace";
import type { Trip } from "../types/local";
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

  return { ...actions, planner: { ...actions.planner, edit } };
}

export const workspaceActions = createWorkspaceActions(store);
