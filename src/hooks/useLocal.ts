import { useEffect, useState, useMemo } from "react";
import { hydrate } from "../services/storage";
import { empty, screens } from "../services/workspace";
import { Local } from "../types/local";

// Standalone host for QA only. The same hydrate and screens accept Redux ports.
export function useLocal() {
  const [data, set] = useState<Local>(),
    [error, fail] = useState(false),
    [status, mark] = useState(""),
    [version, reload] = useState(0);
  const session = useMemo(() => {
    let state = empty;
    let notify = () => {};
    const getState = () => state;
    const replace = (next: Local) => {
      state = next;
      set(next);
      notify();
    };
    const subscribe = (listener: () => void) => {
      notify = listener;
      return () => {
        notify = () => {};
      };
    };
    return {
      store: { getState, subscribe },
      actions: screens(getState, replace),
      restore: (saved: Local) => {
        state = saved;
      },
      retry: () => notify(),
    };
  }, [version]);
  useEffect(() => {
    let alive = true,
      stop: (() => void) | undefined;
    void hydrate(
      session.store,
      (x) => x,
      session.restore,
      () => {
        if (alive) mark("Ошибка записи");
      },
      (s) => {
        if (alive) mark(s === "saving" ? "Сохраняем…" : "Сохранено");
      },
    ).then((bridge) => {
      if (!alive) {
        bridge?.stop();
        return;
      }
      if (!bridge) {
        fail(true);
        return;
      }
      stop = bridge.stop;
      mark("Данные загружены");
      set(session.store.getState());
    });
    return () => {
      alive = false;
      stop?.();
    };
  }, [session]);
  return {
    data,
    error,
    status,
    actions: session.actions,
    retry: session.retry,
    reload: () => {
      fail(false);
      reload((n) => n + 1);
    },
  };
}
