import { useEffect, useRef, useState } from "react";
import { AppState, Button, ScrollView, Text, TextInput } from "react-native";
import { Local, City } from "./src/types/local";
import { user, last } from "./src/services/storage";
import { locate, settings } from "./src/services/location";
import { watchNetwork, load, Report } from "./src/services/offline";
import { demoWeather } from "./src/services/demoWeather";
import { WeatherStatus } from "./src/components/WeatherStatus";
const cities = [
  { name: "Алматы", latitude: 43.2389, longitude: 76.8897 },
  { name: "Астана", latitude: 51.1694, longitude: 71.4491 },
];
const empty: Local = {
  selected: null,
  favorites: [],
  history: [],
  trips: [],
  settings: { theme: "dark", units: "C" },
};
const messages = {
  blocked: "Разрешите доступ в настройках",
  disabled: "GPS выключен",
  denied: "Доступ отклонён",
  timeout: "Время ожидания истекло",
  unavailable: "Геолокация недоступна",
};
export default function App() {
  const [data, set] = useState<Local>(),
    [note, say] = useState("Восстанавливаем данные…"),
    [attempt, retry] = useState(0),
    [online, network] = useState<boolean | null>(null),
    [report, show] = useState<Report>(),
    [editing, edit] = useState<string>(),
    [draft, type] = useState(""),
    [error, warn] = useState("");
  const latest = useRef<Local>(empty);
  const seq = useRef(0),
    queue = useRef(Promise.resolve()),
    returning = useRef(false);
  function update(next: Local) {
    latest.current = next;
    set(next);
    queue.current = queue.current
      .then(() => user.write(next))
      .then(() => warn(""))
      .catch(() => warn("Ошибка сохранения"));
  }
  async function detect(request = true) {
    const id = ++seq.current;
    say("Проверяем разрешение и определяем город…");
    const result = await locate(request);
    if (id !== seq.current) return;
    if (result.status !== "ok") {
      say(messages[result.status] + " · выберите город вручную");
      return;
    }
    say(result.saved ? "" : "GPS не сохранён");
    update({ ...latest.current, selected: result.place });
  }
  useEffect(() => {
    let alive = true;
    async function boot() {
      try {
        const saved = (await user.read()) ?? empty;
        const place = saved.selected ?? (await last.read().catch(() => null));
        if (!alive) return;
        latest.current = { ...saved, selected: place };
        set(latest.current);
        say("");
        if (!saved.selected) void detect();
      } catch {
        say("Ошибка восстановления. Перезапустите приложение.");
      }
    }
    void boot();
    const stop = watchNetwork(network);
    return () => {
      alive = false;
      seq.current++;
      stop();
    };
  }, []);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (data && returning.current && s === "active") {
        returning.current = false;
        void detect(false);
      }
    });
    return () => sub.remove();
  }, [data]);
  const place = data?.selected;
  useEffect(() => {
    let active = true;
    show(undefined);
    if (place && online !== null)
      void load(place, online, demoWeather).then((r) => {
        if (active) show(r);
      });
    return () => {
      active = false;
    };
  }, [place, online, attempt]);
  const light = data?.settings.theme === "light",
    color = light ? "#453027" : "white";
  const button = (title: string, onPress: () => void) => (
    <Button key={title} title={title} color="#FF6D29" onPress={onPress} />
  );
  const trip = data?.trips[0];
  function choose(c: City) {
    if (!data) return;
    seq.current++;
    say("");
    update({
      ...data,
      selected: c,
      history: [c, ...data.history.filter((x) => x.name !== c.name)],
    });
  }
  return (
    <ScrollView
      style={{ backgroundColor: light ? "#fff" : "#161316" }}
      contentContainerStyle={{ padding: 24, paddingVertical: 70, gap: 10 }}
    >
      <Text style={{ color, fontSize: 30, fontWeight: "700" }}>
        WeatherTrip · QA
      </Text>
      <Text style={{ color }}>
        {note} {error}
      </Text>
      {data && (
        <>
          <WeatherStatus
            selected={!!place}
            retry={() => retry((n) => n + 1)}
            online={online}
            report={report}
          />
          {button("Моя геопозиция", () => void detect())}
          {button("Настройки доступа", () => {
            returning.current = true;
            void settings().catch(() => say("Откройте настройки вручную"));
          })}
          {cities.map((c) => button(c.name, () => choose(c)))}
          {place &&
            button("В избранное", () =>
              update({
                ...data,
                favorites: [
                  place,
                  ...data.favorites.filter((x) => x.name !== place.name),
                ],
              }),
            )}
          <Text style={{ color }}>
            Избранное · {data.favorites.map((c) => c.name).join(", ")}
            {"\n"}История · {data.history.map((c) => c.name).join(", ")}
          </Text>
          {button("Сменить тему", () =>
            update({
              ...data,
              settings: { ...data.settings, theme: light ? "dark" : "light" },
            }),
          )}
          {!trip &&
            place &&
            button("Создать поездку на сегодня", () => {
              const day = new Date(
                Date.now() - new Date().getTimezoneOffset() * 60000,
              )
                .toISOString()
                .slice(0, 10);
              update({
                ...data,
                trips: [
                  {
                    id: "demo",
                    city: place,
                    start: day,
                    end: day,
                    parameters: {},
                    items: [],
                  },
                ],
              });
            })}
          {trip && (
            <>
              <Text style={{ color }}>
                {trip.city.name} · {trip.start} · собрано{" "}
                {trip.items.filter((i) => i.packed).length}/{trip.items.length}
              </Text>
              <TextInput
                style={{
                  color,
                  borderColor: "#BABABA",
                  borderWidth: 1,
                  padding: 12,
                }}
                placeholderTextColor="#999"
                placeholder="Название вещи"
                value={draft}
                onChangeText={type}
              />
              <Text style={{ color }}>
                Нажмите для отметки, удерживайте для правки
              </Text>
              {place &&
                button("Сменить город поездки на " + place.name, () =>
                  update({
                    ...data,
                    trips: [{ ...trip, city: place }, ...data.trips.slice(1)],
                  }),
                )}
              {editing &&
                button("Удалить вещь", () => {
                  update({
                    ...data,
                    trips: [
                      {
                        ...trip,
                        items: trip.items.filter((x) => x.id !== editing),
                      },
                      ...data.trips.slice(1),
                    ],
                  });
                  edit(undefined);
                  type("");
                })}
              {button(editing ? "Сохранить название" : "Добавить", () => {
                if (draft.trim()) {
                  update({
                    ...data,
                    trips: [
                      {
                        ...trip,
                        items: editing
                          ? trip.items.map((x) =>
                              x.id === editing
                                ? { ...x, name: draft.trim() }
                                : x,
                            )
                          : [
                              ...trip.items,
                              {
                                id: String(Date.now()),
                                name: draft.trim(),
                                packed: false,
                                source: "manual",
                              },
                            ],
                      },
                      ...data.trips.slice(1),
                    ],
                  });
                  edit(undefined);
                  type("");
                }
              })}
              {trip.items.map((i) => (
                <Text
                  key={i.id}
                  style={{ color, fontSize: 18, padding: 10 }}
                  onPress={() =>
                    update({
                      ...data,
                      trips: [
                        {
                          ...trip,
                          items: trip.items.map((x) =>
                            x === i ? { ...x, packed: !x.packed } : x,
                          ),
                        },
                        ...data.trips.slice(1),
                      ],
                    })
                  }
                  onLongPress={() => {
                    edit(i.id);
                    type(i.name);
                  }}
                >
                  {i.packed ? "✓" : "○"} {i.name}
                </Text>
              ))}
            </>
          )}
        </>
      )}
    </ScrollView>
  );
}
