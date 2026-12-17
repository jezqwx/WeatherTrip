import { recover } from "../services/storage";
import { initializePersistence } from "./persistence";
import type { AppStore } from "./store";

type Status = "loading" | "readError" | "recoveryError" | "ready" | "saving" | "writeError";

// One hydration and one write queue per store, independent of React effect lifetimes.
export function createPersistenceSession(store: AppStore) {
  const listeners = new Set<() => void>();
  let status: Status = "loading";
  let started = false;
  let bridge: Awaited<ReturnType<typeof initializePersistence>> = null;
  let unsubscribe: (() => void) | undefined;

  function publish(next: Status) {
    status = next;
    listeners.forEach((notify) => notify());
  }

  async function start(fromBackup = false) {
    if (started || bridge) return;
    started = true;
    publish("loading");
    try {
      if (fromBackup) await recover();
      const connection = await initializePersistence(
        store,
        () => { if (bridge) publish("writeError"); },
        (value) => publish(value === "saving" ? "saving" : "ready"),
      );
      if (!connection) {
        publish("readError");
        return;
      }
      bridge = connection;
      if (listeners.size) unsubscribe = connection.stop;
      else connection.stop();
      publish("ready");
    } catch {
      publish(fromBackup ? "recoveryError" : "readError");
    } finally {
      started = false;
    }
  }

  function subscribe(notify: () => void) {
    listeners.add(notify);
    if (bridge && !unsubscribe) {
      // hydrate exposes the same change-detecting save callback as retry.
      // Reattach it without re-reading an older snapshot over unsaved edits.
      unsubscribe = store.subscribe(bridge.retry);
    } else if (!bridge && status === "loading") {
      void start();
    }
    return () => {
      listeners.delete(notify);
      if (!listeners.size) {
        unsubscribe?.();
        unsubscribe = undefined;
      }
    };
  }

  return {
    subscribe,
    getSnapshot: () => status,
    retryRead: () => start(),
    restoreBackup: () => start(true),
    retryWrite: () => { if (status === "writeError") bridge?.retry(); },
    flush: () => bridge?.flush(),
  };
}
