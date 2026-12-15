import { City, Local, Trip, Item, local } from "../types/local";
import { cityId } from "./storage";

export const empty: Local = {
  selected: null,
  history: [],
  favorites: [],
  trips: [],
  settings: { theme: "dark", units: "C" },
};
export type Search = (query: string) => Promise<City[]>;
export type Change = (next: Local) => void;
export function progress(items: Item[]) {
  const count = items.filter((x) => x.packed).length;
  return {
    count,
    total: items.length,
    percent: items.length ? Math.round((count * 100) / items.length) : 0,
  };
}
export function screens(get: () => Local, commit: Change) {
  const patch = (changes: Partial<Local>) => {
    const next = { ...get(), ...changes };
    if (!local(next)) throw Error("Проверьте поля и даты поездки");
    commit(next);
  };
  const without = (list: City[], c: City) =>
    list.filter((x) => cityId(x) !== cityId(c));
  function select(c: City, gps = false) {
    patch({
      selected: c,
      autoLocation: gps,
      ...(gps
        ? {}
        : { history: [c, ...without(get().history, c)].slice(0, 50) }),
    });
  }
  function save(t: Trip) {
    const trips = get().trips;
    patch({
      trips: trips.some((x) => x.id === t.id)
        ? trips.map((x) => (x.id === t.id ? t : x))
        : [t, ...trips],
    });
  }
  function checklist(id: string, edit: (items: Item[]) => Item[]) {
    const trip = get().trips.find((t) => t.id === id);
    if (!trip) throw Error("Поездка не найдена");
    save({ ...trip, items: edit(trip.items) });
  }
  return {
    home: { select, manual: () => patch({ autoLocation: false }) },
    search: {
      choose: (c: City) => select(c),
      clear: () => patch({ history: [] }),
    },
    favorites: {
      toggle: (c: City) => {
        const list = get().favorites,
          rest = without(list, c);
        patch({ favorites: rest.length === list.length ? [c, ...list] : rest });
      },
    },
    planner: {
      save,
      remove: (id: string) =>
        patch({ trips: get().trips.filter((t) => t.id !== id) }),
    },
    checklist: {
      put: (id: string, item: Item) =>
        checklist(id, (items) =>
          items.some((x) => x.id === item.id)
            ? items.map((x) => (x.id === item.id ? item : x))
            : [...items, item],
        ),
      toggle: (id: string, key: string) =>
        checklist(id, (items) =>
          items.map((x) => (x.id === key ? { ...x, packed: !x.packed } : x)),
        ),
      remove: (id: string, key: string) =>
        checklist(id, (items) => items.filter((x) => x.id !== key)),
    },
    settings: {
      change: (values: Partial<Local["settings"]>) =>
        patch({ settings: { ...get().settings, ...values } }),
    },
  };
}
