import { configureStore, createSlice, PayloadAction } from "@reduxjs/toolkit";
import { hydrate, user } from "../services/storage";
import { empty, screens } from "../services/workspace";
import type { Local } from "../types/local";

jest.mock("@react-native-async-storage/async-storage", () =>
  jest.requireActual(
    "@react-native-async-storage/async-storage/jest/async-storage-mock",
  ),
);

test("Redux Toolkit restores before subscription and only persists selected fields", async () => {
  const city = { name: "Алматы", latitude: 43, longitude: 76 };
  await user.write({ ...empty, selected: city });
  const slice = createSlice({
    name: "integrationFixture",
    initialState: { local: empty, loading: false },
    reducers: {
      apply(
        state: { local: Local; loading: boolean },
        next: PayloadAction<Local>,
      ) {
        state.local = next.payload;
      },
      start(state: { local: Local; loading: boolean }) {
        state.loading = true;
      },
    },
  });
  const store = configureStore({ reducer: slice.reducer });
  const commit = (next: Local) => store.dispatch(slice.actions.apply(next));
  const error = jest.fn();
  const writes = jest.spyOn(user, "write");
  try {
    const bridge = await hydrate(store, (s) => s.local, commit, error);
    expect(store.getState().local.selected).toEqual(city);
    store.dispatch(slice.actions.start());
    await bridge?.flush();
    expect(writes).not.toHaveBeenCalled();
    const ports = screens(() => store.getState().local, commit);
    ports.favorites.toggle(city);
    ports.settings.change({ theme: "light" });
    await bridge?.flush();
    expect(await user.read()).toEqual({
      ...empty,
      selected: city,
      favorites: [city],
      settings: { theme: "light", units: "C" },
    });
    expect(store.getState().loading).toBe(true);
    expect(error).not.toHaveBeenCalled();
    bridge?.stop();
  } finally {
    writes.mockRestore();
  }
});
