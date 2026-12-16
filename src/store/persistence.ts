import { hydrate } from "../services/storage";
import { selectLocal } from "./selectors";
import { restoreLocal } from "./slices/tripSlice";
import type { AppStore } from "./store";

// Call once before showing editable screens. A null result requires recovery.
export function initializePersistence(
  target: AppStore,
  onError: (error: unknown) => void,
  onStatus?: (status: "saving" | "saved") => void,
) {
  return hydrate(
    target,
    selectLocal,
    (data) => target.dispatch(restoreLocal(data)),
    onError,
    onStatus,
  );
}
