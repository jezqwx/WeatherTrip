import { configureStore } from "@reduxjs/toolkit";
import { tripSlice } from "./slices/tripSlice";

export function createAppStore() {
  return configureStore({ reducer: { trip: tripSlice.reducer } });
}

export const store = createAppStore();
export type AppStore = ReturnType<typeof createAppStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];
