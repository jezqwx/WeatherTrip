import { createSelector } from "@reduxjs/toolkit";
import { progress } from "../services/workspace";
import type { Item, Local } from "../types/local";
import type { RootState } from "./store";

export const selectLocal = createSelector(
  [(state: RootState) => state.trip],
  ({ selected, autoLocation, favorites, history, trips, settings }): Local => ({
    selected,
    ...(autoLocation === undefined ? {} : { autoLocation }),
    favorites,
    history,
    trips,
    settings,
  }),
);

export const selectSelectedCity = (state: RootState) => state.trip.selected;
export const selectAutoLocation = (state: RootState) => state.trip.autoLocation ?? false;
export const selectFavorites = (state: RootState) => state.trip.favorites;
export const selectHistory = (state: RootState) => state.trip.history;
export const selectTrips = (state: RootState) => state.trip.trips;
export const selectSettings = (state: RootState) => state.trip.settings;

export const selectTripById = createSelector(
  [selectTrips, (_state: RootState, id: string) => id],
  (trips, id) => trips.find((trip) => trip.id === id),
);

const noItems: Item[] = [];
Object.freeze(noItems);

export function selectTripItems(state: RootState, id: string) {
  return selectTripById(state, id)?.items ?? noItems;
}

export const selectTripProgress = createSelector([selectTripItems], progress);

export const selectSearchQuery = (state: RootState) => state.search.query;
export const selectSearchLanguage = (state: RootState) => state.search.language;
export const selectSearchResults = (state: RootState) => state.search.results;
export const selectSearchStatus = (state: RootState) => state.search.status;
export const selectSearchError = (state: RootState) => state.search.error;
