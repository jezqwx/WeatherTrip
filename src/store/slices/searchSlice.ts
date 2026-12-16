import {
  createListenerMiddleware, createSlice, isAnyOf, nanoid, type PayloadAction,
} from "@reduxjs/toolkit";
import { searchCities, canSearch, type SearchLanguage } from "../../services/weather/geocodingApi";
import { RequestError } from "../../services/weather/http";
import type { City } from "../../types/local";

type SearchInput = {
  query: string;
  language: SearchLanguage;
  online?: boolean | null;
};

type SearchFailure = { kind: RequestError["kind"]; status?: number };
type SearchState = {
  query: string;
  language: SearchLanguage;
  results: City[];
  status: "idle" | "loading" | "success" | "empty" | "error";
  error: SearchFailure | null;
  requestId: string | null;
};

const initialState: SearchState = {
  query: "", language: "ru", results: [], status: "idle", error: null, requestId: null,
};

export const searchSlice = createSlice({
  name: "search",
  initialState,
  reducers: {
    searchChanged: {
      prepare(input: SearchInput) {
        return { payload: { ...input, id: nanoid() } };
      },
      reducer(_state, { payload }: PayloadAction<SearchInput & { id: string }>): SearchState {
        const { query, language, online, id } = payload;
        const next = { ...initialState, query, language };
        if (!canSearch(query)) return next;
        if (online === false) return { ...next, status: "error", error: { kind: "network" } };
        return { ...next, status: "loading", requestId: id };
      },
    },
    cancelSearch(state) {
      return { ...initialState, query: state.query, language: state.language };
    },
    clearSearch(state) {
      return { ...initialState, language: state.language };
    },
    received(state, { payload }: PayloadAction<{ id: string; results: City[] }>) {
      if (state.requestId !== payload.id) return;
      state.results = payload.results;
      state.status = payload.results.length ? "success" : "empty";
      state.requestId = null;
    },
    failed(state, { payload }: PayloadAction<{ id: string; error: SearchFailure }>) {
      if (state.requestId !== payload.id) return;
      state.status = "error";
      state.error = payload.error;
      state.requestId = null;
    },
  },
});

export const { searchChanged, cancelSearch, clearSearch } = searchSlice.actions;

// Each store owns its timers and in-flight requests. Redux holds only serializable data.
export function createSearchListener() {
  const listener = createListenerMiddleware();
  listener.startListening({
    matcher: isAnyOf(searchChanged, cancelSearch, clearSearch),
    effect: async (action, api) => {
      api.cancelActiveListeners();
      if (!searchChanged.match(action)) return;
      const { query, language, id, online } = action.payload;
      if (online === false || !canSearch(query)) return;
      try {
        await api.delay(350);
        const results = await searchCities(query, language, api.signal);
        if (!api.signal.aborted) api.dispatch(searchSlice.actions.received({ id, results }));
      } catch (cause) {
        if (api.signal.aborted) return;
        const error: SearchFailure = cause instanceof RequestError
          ? { kind: cause.kind, status: cause.status }
          : { kind: "invalid" };
        api.dispatch(searchSlice.actions.failed({ id, error }));
      }
    },
  });
  return listener.middleware;
}
