import { configureStore } from "@reduxjs/toolkit";
import { tripSlice } from "./slices/tripSlice";
import { createSearchListener, searchSlice } from "./slices/searchSlice";
import { createPersistenceSession } from "./persistenceSession";

export function createAppStore() {
  return configureStore({
    reducer: { trip: tripSlice.reducer, search: searchSlice.reducer },
    middleware: (defaults) => defaults().prepend(createSearchListener()),
  });
}

export const store = createAppStore();
export const persistenceSession = createPersistenceSession(store);
export type AppStore = ReturnType<typeof createAppStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];
