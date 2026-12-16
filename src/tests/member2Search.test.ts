import db from "@react-native-async-storage/async-storage";
import { user } from "../services/storage";
import { empty } from "../services/workspace";
import { searchCities } from "../services/weather/geocodingApi";
import { initializePersistence } from "../store/persistence";
import { selectLocal, selectSearchResults, selectSearchStatus } from "../store/selectors";
import { cancelSearch, clearSearch, searchChanged, searchSlice } from "../store/slices/searchSlice";
import { createAppStore } from "../store/store";
import { createWorkspaceActions } from "../store/workspaceAdapter";

jest.mock("@react-native-async-storage/async-storage", () =>
  jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

const london = {
  name: "London", latitude: 51.5, longitude: -0.12, country: "United Kingdom",
  country_code: "GB", admin1: "England", timezone: "Europe/London", id: 2643743,
  feature_code: "PPLC",
};
const place = {
  name: london.name, latitude: london.latitude, longitude: london.longitude,
  country: london.country, countryCode: "GB", admin1: "England",
  timezone: london.timezone, geocodingId: london.id,
};
const other = { name: "London", latitude: 42.98, longitude: -81.25 };
const response = (body: unknown) => new Response(JSON.stringify(body));
const input = (query: string) => searchChanged({ query, language: "en" });

beforeEach(async () => {
  await db.clear();
  jest.useFakeTimers();
  jest.spyOn(globalThis, "fetch").mockRejectedValue(Error("unexpected request"));
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test.each(["ru", "en", "kk"] as const)("encodes the query and %s locale", async (language) => {
  const fetch = jest.mocked(globalThis.fetch);
  fetch.mockResolvedValueOnce(response({ results: [] }));
  await searchCities("  Қала & Москва + São #1  ", language);
  const url = new URL(String(fetch.mock.calls[0][0]));
  expect(url.origin + url.pathname).toBe("https://geocoding-api.open-meteo.com/v1/search");
  expect(url.searchParams.get("name")).toBe("Қала & Москва + São #1");
  expect(url.searchParams.get("language")).toBe(language);
  expect(url.searchParams.get("count")).toBe("10");
  expect(url.searchParams.get("format")).toBe("json");
  expect(url.searchParams.has("countryCode")).toBe(false);
});

test.each(["", "  ", " Я ", "Қ", "🌍"])("skips short input %p", async (query) => {
  expect(await searchCities(query)).toEqual([]);
  expect(fetch).not.toHaveBeenCalled();
});

test("two characters trigger search, preserving namesakes and optional metadata", async () => {
  jest.mocked(fetch).mockResolvedValueOnce(response({
    results: [london, other, { ...other, feature_code: "PK" }],
  }));
  expect(await searchCities("Lo")).toStrictEqual([place, other]);
});

test.each([{ results: [] }, { generationtime_ms: 0.2 }])("valid empty response %#", async (body) => {
  jest.mocked(fetch).mockResolvedValueOnce(response(body));
  expect(await searchCities("NoMatch")).toEqual([]);
});

test.each([null, {}, { results: null }, { results: {} }, { results: [null] },
  { results: [{ ...london, latitude: 91 }] }, { results: [{ ...london, longitude: "2" }] },
  { results: [{ ...london, id: -1 }] }, { results: [{ ...london, name: " " }] },
])("rejects malformed search response %#", async (body) => {
  jest.mocked(fetch).mockResolvedValueOnce(response(body));
  await expect(searchCities("London")).rejects.toMatchObject({ kind: "invalid" });
});

test.each([400, 429, 503])("reports HTTP %i in Redux without forecast text", async (status) => {
  jest.mocked(fetch).mockResolvedValueOnce(new Response("error", { status }));
  const store = createAppStore();
  store.dispatch(input("London"));
  await jest.advanceTimersByTimeAsync(350);
  expect(store.getState().search).toMatchObject({ status: "error", error: { kind: "http", status } });
});

test("malformed JSON and transport errors remain distinct", async () => {
  jest.mocked(fetch).mockResolvedValueOnce(new Response("{")).mockRejectedValueOnce(Error("offline"));
  await expect(searchCities("London")).rejects.toMatchObject({ kind: "json" });
  await expect(searchCities("London")).rejects.toMatchObject({ kind: "network" });
});

test("timeout aborts the geocoding request", async () => {
  jest.mocked(fetch).mockImplementationOnce((_url, options) =>
    new Promise<Response>((_resolve, reject) => {
      options?.signal?.addEventListener("abort", () => reject(Error("aborted")));
    }),
  );
  const pending = expect(searchCities("London")).rejects.toMatchObject({ kind: "timeout" });
  await jest.advanceTimersByTimeAsync(14000);
  await pending;
});

test("debounces input and keeps results separate from selected city and history", async () => {
  const store = createAppStore();
  jest.mocked(fetch).mockResolvedValueOnce(response({ results: [london] }));
  expect(selectSearchStatus(store.getState())).toBe("idle");
  store.dispatch(input("Lo"));
  await jest.advanceTimersByTimeAsync(200);
  store.dispatch(input("London"));
  await jest.advanceTimersByTimeAsync(349);
  expect(fetch).not.toHaveBeenCalled();
  expect(selectSearchStatus(store.getState())).toBe("loading");
  await jest.advanceTimersByTimeAsync(1);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(selectSearchStatus(store.getState())).toBe("success");
  expect(selectSearchResults(store.getState())).toEqual([place]);
  expect(selectLocal(store.getState())).toStrictEqual(empty);
  jest.mocked(fetch).mockResolvedValueOnce(response({ generationtime_ms: 1 }));
  store.dispatch(input("Nothing"));
  await jest.advanceTimersByTimeAsync(350);
  expect(selectSearchStatus(store.getState())).toBe("empty");
  expect(selectSearchResults(store.getState())).toEqual([]);
});

function delayResponse() {
  let finish!: (value: Response) => void;
  const pending = new Promise<Response>((resolve) => { finish = resolve; });
  jest.mocked(fetch).mockReturnValueOnce(pending);
  return () => finish(response({ results: [other] }));
}

test.each(["clear", "cancel", "short"])("%s blocks a late result", async (mode) => {
  const store = createAppStore();
  const finish = delayResponse();
  store.dispatch(input("London"));
  await jest.advanceTimersByTimeAsync(350);
  const signal = jest.mocked(fetch).mock.calls[0][1]?.signal;
  store.dispatch(mode === "clear" ? clearSearch() : mode === "cancel" ? cancelSearch() : input("L"));
  expect(signal?.aborted).toBe(true);
  finish();
  await jest.advanceTimersByTimeAsync(400);
  expect(store.getState().search).toMatchObject({
    status: "idle", results: [], error: null, query: mode === "clear" ? "" : mode === "short" ? "L" : "London",
  });
});

test.each(["language", "query"])("changing %s invalidates old successes and failures", async (mode) => {
  const store = createAppStore();
  const finish = delayResponse();
  const first = input("London");
  store.dispatch(first);
  await jest.advanceTimersByTimeAsync(350);
  jest.mocked(fetch).mockResolvedValueOnce(response({ results: [london] }));
  store.dispatch(mode === "language" ? searchChanged({ query: "London", language: "kk" }) : input("London, GB"));
  const id = first.payload.id;
  store.dispatch(searchSlice.actions.failed({ id, error: { kind: "network" } }));
  expect(selectSearchStatus(store.getState())).toBe("loading");
  await jest.advanceTimersByTimeAsync(350);
  if (mode === "language") expect(fetch).toHaveBeenLastCalledWith(expect.stringContaining("language=kk"), expect.anything());
  finish();
  store.dispatch(searchSlice.actions.received({ id, results: [other] }));
  await jest.advanceTimersByTimeAsync(0);
  expect(store.getState().search).toMatchObject({ status: "success", results: [place] });
});

test("trip destination leaves GPS alone, home uses manual selection and deduplicates history", () => {
  const store = createAppStore();
  const actions = createWorkspaceActions(store);
  actions.home.select(other, true);
  expect(actions.search.confirmCity(place, "trip")).toEqual(place);
  expect(store.getState().trip).toMatchObject({ selected: other, autoLocation: true, history: [] });
  const manual = jest.fn((city: typeof other) => actions.home.select(city, false));
  actions.search.confirmCity(place, { manual });
  actions.search.confirmCity(place, { manual });
  expect(manual).toHaveBeenCalledWith(place);
  actions.favorites.toggle(place);
  expect(store.getState().trip).toMatchObject({
    selected: place, autoLocation: false, history: [place], favorites: [place],
  });
  actions.favorites.toggle({ ...place, name: "Лондон" });
  expect(store.getState().trip.favorites).toEqual([]);
});

test("search never persists and restored local data remains usable offline", async () => {
  const saved = {
    ...empty, favorites: [place], history: [other],
    trips: [{ id: "t", city: place, start: "2026-12-20", end: "2026-12-21", items: [], parameters: {} }],
  };
  await user.write(saved);
  const store = createAppStore();
  const bridge = await initializePersistence(store, jest.fn());
  expect(bridge).not.toBeNull();
  const writes = jest.spyOn(user, "write");
  jest.mocked(fetch).mockResolvedValueOnce(response({ results: [other] }));
  store.dispatch(input("London"));
  await jest.advanceTimersByTimeAsync(350);
  store.dispatch(searchChanged({ query: "Астана", language: "kk", online: false }));
  expect(store.getState().search).toMatchObject({ status: "error", error: { kind: "network" } });
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(selectLocal(store.getState())).toEqual(saved);
  await bridge?.flush();
  expect(writes).not.toHaveBeenCalled();
  createWorkspaceActions(store).settings.change({ units: "F" });
  await bridge?.flush();
  bridge?.stop();
  expect(await user.read()).toStrictEqual({ ...saved, settings: { ...saved.settings, units: "F" } });
});
