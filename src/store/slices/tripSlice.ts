import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { empty } from "../../services/workspace";
import type { Local } from "../../types/local";

function replaceLocal(_state: Local, action: PayloadAction<Local>) {
  return action.payload;
}

export const tripSlice = createSlice({
  name: "trip",
  initialState: empty,
  reducers: {
    restoreLocal: replaceLocal,
    applyLocal: replaceLocal,
  },
});

export const { restoreLocal, applyLocal } = tripSlice.actions;
