import { useState } from "react";
import {
  Alert,
  ScrollView,
  Text,
  TextInput,
  View,
  Pressable,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { City, Local, Trip, Item, dateOnly } from "../types/local";
import { useLocal } from "../hooks/useLocal";
import { useWeather } from "../hooks/useWeather";
import { Loader } from "../services/offline";
import { Search, progress } from "../services/workspace";
import { cityId } from "../services/storage";
import { WeatherStatus, temperature } from "../components/WeatherStatus";

const tabs = [
  "☀ Погода",
  "⌕ Поиск",
  "↗ Поездки",
  "✓ Багаж",
  "♡ Избранное",
  "⚙ Настройки",
];
const cities: City[] = [
  { name: "Алматы", latitude: 43.2389, longitude: 76.8897 },
  { name: "Астана", latitude: 51.1694, longitude: 71.4491 },
];
const today = () =>
  new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
const uid = () =>
  Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
type Props = ReturnType<typeof useLocal> & {
  data: Local;
  loader: Loader;
  search: Search;
};
export function Checks({
  data,
  actions,
  status,
  retry,
  loader,
  search,
}: Props) {
  const {
    selected: c,
    history,
    trips,
    favorites,
    settings: { units, theme },
  } = data;
  const w = useWeather(c, !!data.autoLocation, actions.home.select, loader);
  const [tab, go] = useState(0),
    [query, type] = useState(""),
    [found, results] = useState<City[]>([]),
    [message, info] = useState("");
  const [sequence] = useState(makeSequence);
  const [id, pick] = useState(""),
    [start, from] = useState(today),
    [end, to] = useState(today),
    [notes, describe] = useState(""),
    [destination, dest] = useState<City | null>(null);
  const [item, edit] = useState<Item>(),
    [name, rename] = useState("");
  const trip = trips.find((t) => t.id === id);
  const dark = theme === "dark",
    color = dark ? "#FFFFFF" : "#161316",
    panel = dark ? "#292327" : "#FFFFFF",
    accent = "#FF6D29";
  const forecast = w.report?.value?.data;
  const fav = (place: City) =>
    favorites.some((x) => cityId(x) === cityId(place));
  function button(
    title: string,
    action: () => void,
    active = false,
    key = title,
  ) {
    return (
      <Pressable
        accessibilityRole="button"
        key={key}
        onPress={action}
        style={({ pressed }) => ({
          paddingHorizontal: 16,
          paddingVertical: 13,
          borderRadius: 24,
          backgroundColor: active ? accent : panel,
          opacity: pressed ? 0.65 : 1,
          maxWidth: "100%",
          borderWidth: 1,
          borderColor: dark ? "#ffffff18" : "#45302722",
        })}
      >
        <Text
          style={{
            color: active ? "#161316" : color,
            fontWeight: "500",
            fontSize: 15,
          }}
        >
          {title}
        </Text>
      </Pressable>
    );
  }
  function field(label: string, value: string, change: (s: string) => void) {
    return (
      <View style={{ gap: 5 }}>
        <Text style={{ color }}>{label}</Text>
        <TextInput
          accessibilityLabel={label}
          style={{
            backgroundColor: panel,
            color,
            padding: 15,
            borderRadius: 16,
            fontSize: 17,
          }}
          value={value}
          onChangeText={change}
        />
      </View>
    );
  }
  function title(label: string) {
    return (
      <Text style={{ color, fontSize: 21, fontWeight: "600", marginTop: 10 }}>
        {label}
      </Text>
    );
  }
  function select(place: City) {
    w.manual(place);
    go(0);
  }
  function list(rows: City[]) {
    return rows.map((place) =>
      button(place.name, () => select(place), false, cityId(place)),
    );
  }
  async function find() {
    const n = sequence.next();
    results([]);
    if (query.trim().length < 2) {
      info("Введите минимум две буквы");
      return;
    }
    if (w.online === false) {
      info("Нет сети. Выберите сохранённый город");
      return;
    }
    info("Ищем…");
    try {
      const rows = await search(query);
      if (sequence.isCurrent(n)) {
        results(rows);
        info(rows.length ? "" : "Город не найден");
      }
    } catch {
      if (sequence.isCurrent(n))
        info("Не удалось загрузить города. Повторите поиск");
    }
  }
  function draft(t?: Trip) {
    pick(t?.id ?? "");
    from(t?.start ?? today());
    to(t?.end ?? today());
    describe(t?.parameters.notes ?? "");
    dest(t?.city ?? c);
    edit(undefined);
    rename("");
  }
  function save() {
    const city = destination ?? c;
    if (!city) return Alert.alert("Сначала выберите город");
    if (!dateOnly(start) || !dateOnly(end) || start > end)
      return Alert.alert(
        "Проверьте даты",
        "Формат ГГГГ-ММ-ДД. Конец поездки не может быть раньше начала.",
      );
    const next = {
      id: trip?.id ?? uid(),
      city,
      start,
      end,
      parameters: { ...trip?.parameters, notes },
      items: trip?.items ?? [],
    };
    actions.planner.save(next);
    draft(next);
    go(3);
  }
  const packing = progress(trip?.items ?? []);
  const temp = (v: number) => temperature(v, units);
  const row = { flexDirection: "row", flexWrap: "wrap", gap: 8 } as const;
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={{ flex: 1, backgroundColor: dark ? "#161316" : "#F6F2EF" }}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{
          paddingHorizontal: 18,
          paddingTop: Platform.OS === "android" ? 54 : 18,
          paddingBottom: 80,
          gap: 12,
        }}
      >
        <Text style={{ color, fontSize: 29, fontWeight: "600" }}>
          WeatherTrip{" "}
          <Text style={{ color: dark ? accent : "#453027", fontSize: 16 }}>
            {" "}
            / Проверка
          </Text>
        </Text>
        <Text
          accessibilityLiveRegion="polite"
          style={{ color: dark ? "#BABABA" : "#453027" }}
        >
          {status} ·{" "}
          {w.online === null
            ? "Проверяем сеть"
            : w.online
              ? "В сети"
              : "Офлайн"}
        </Text>
        {status === "Ошибка записи" &&
          button("Повторить сохранение", retry, true)}
        <View style={row}>
          {tabs.map((t, i) => button(t, () => go(i), tab === i))}
        </View>
        {tab === 0 && (
          <>
            <WeatherStatus
              selected={!!c}
              report={w.report}
              retry={w.retry}
              online={w.online}
              units={units}
            />
            <Text style={{ color }}>
              {data.autoLocation ? "GPS" : "Ручной выбор"}{" "}
              {c
                ? " · " + c.latitude.toFixed(3) + ", " + c.longitude.toFixed(3)
                : ""}
            </Text>
            {!!w.notice && <Text style={{ color }}>{w.notice}</Text>}
            <View style={row}>
              {!w.busy &&
                button("◎ Моя геопозиция", () => void w.detect(), true)}
              {button("Доступ к GPS", () => void w.openSettings())}
              {button("Выбрать город", () => go(1))}
              {c &&
                button(
                  fav(c) ? "♥ Удалить из избранного" : "♡ В избранное",
                  () => actions.favorites.toggle(c),
                )}
              {c && button("Обновить", w.retry)}
            </View>
            {forecast && (
              <>
                {title("По часам · местное время")}
                <ScrollView horizontal contentContainerStyle={{ gap: 8 }}>
                  {forecast.hourly
                    .filter((x) => x.time >= forecast.current.time.slice(0, 13))
                    .map((x) => (
                      <View
                        key={x.time}
                        style={{
                          backgroundColor: panel,
                          padding: 15,
                          borderRadius: 20,
                          gap: 10,
                        }}
                      >
                        <Text style={{ color }}>
                          {x.time.slice(5, 10)} · {x.time.slice(11, 16)}
                        </Text>
                        <Text style={{ color, fontSize: 20 }}>
                          {temp(x.temp)}
                        </Text>
                      </View>
                    ))}
                </ScrollView>
                {title("Семь дней · минимум и максимум")}
                {forecast.daily.map((d) => (
                  <Text
                    key={d.time}
                    style={{
                      color,
                      backgroundColor: panel,
                      borderRadius: 14,
                      overflow: "hidden",
                      padding: 14,
                    }}
                  >
                    {d.time} {temp(d.min)} / {temp(d.max)}
                  </Text>
                ))}
              </>
            )}
          </>
        )}
        {tab === 1 && (
          <>
            {field("Название города", query, (s) => {
              type(s);
              sequence.next();
              results([]);
              info("");
            })}
            {button("Найти", () => void find(), true)}
            {!!message && <Text style={{ color }}>{message}</Text>}
            {list(found)}
            {title("Быстрый выбор")}
            {list(cities)}
            {title("История")}
            {history.length ? (
              <>
                {list(history)}
                {button("Очистить историю", actions.search.clear)}
              </>
            ) : (
              <Text style={{ color }}>Здесь появятся выбранные города</Text>
            )}
          </>
        )}
        {(tab === 2 || tab === 3) && (
          <>
            {title("Мои поездки")}
            {trips.map((t) =>
              button(
                t.city.name + " · " + t.start + " — " + t.end,
                () => draft(t),
                id === t.id,
                t.id,
              ),
            )}
            {button("＋ Новая поездка", () => {
              draft();
              go(2);
            })}
          </>
        )}
        {tab === 2 && (
          <>
            {title(
              (trip ? "Изменить" : "Создать") +
                " · " +
                ((destination ?? c)?.name ?? "Выберите город"),
            )}
            {c && button("Использовать " + c.name, () => dest(c))}
            {field("Начало · ГГГГ-ММ-ДД", start, from)}
            {field("Конец · ГГГГ-ММ-ДД", end, to)}
            {field("Параметры поездки", notes, describe)}
            {button("Сохранить и открыть багаж", save, true)}
            {trip &&
              button("Удалить поездку", () =>
                Alert.alert("Удалить поездку и вещи?", trip.city.name, [
                  { text: "Отмена" },
                  {
                    text: "Удалить",
                    style: "destructive",
                    onPress: () => {
                      actions.planner.remove(trip.id);
                      draft();
                    },
                  },
                ]),
              )}
          </>
        )}
        {tab === 3 &&
          (trip ? (
            <>
              {title(
                "Собрано " +
                  packing.count +
                  " из " +
                  packing.total +
                  " · " +
                  packing.percent +
                  "%",
              )}
              <View
                style={{ backgroundColor: panel, borderRadius: 8, height: 8 }}
              >
                <View
                  style={{
                    width: (packing.percent + "%") as `${number}%`,
                    backgroundColor: accent,
                    height: 8,
                    borderRadius: 8,
                  }}
                />
              </View>
              {field("Вещь", name, rename)}
              {button(
                item ? "Сохранить название" : "＋ Добавить",
                () => {
                  if (!name.trim()) return Alert.alert("Введите название");
                  const current = trip.items.find((x) => x.id === item?.id);
                  actions.checklist.put(trip.id, {
                    ...(current ?? {
                      id: uid(),
                      source: "manual",
                      packed: false,
                    }),
                    name: name.trim(),
                  });
                  edit(undefined);
                  rename("");
                },
                true,
              )}
              {trip.items.map((x) => (
                <View key={x.id} style={{ gap: 6 }}>
                  {button(
                    (x.packed ? "✓ " : "○ ") +
                      x.name +
                      (x.source === "recommended" ? " · рекомендация" : ""),
                    () => actions.checklist.toggle(trip.id, x.id),
                    x.packed,
                  )}
                  <View style={row}>
                    {button("Изменить", () => {
                      edit(x);
                      rename(x.name);
                    })}
                    {button("Удалить", () => {
                      actions.checklist.remove(trip.id, x.id);
                      if (item?.id === x.id) {
                        edit(undefined);
                        rename("");
                      }
                    })}
                  </View>
                </View>
              ))}
            </>
          ) : (
            <Text style={{ color }}>Выберите поездку или создайте новую</Text>
          ))}
        {tab === 4 && (
          <>
            {title("Избранные города")}
            {favorites.length ? (
              favorites.map((f) => (
                <View key={cityId(f)} style={{ gap: 6 }}>
                  {button(f.name, () => select(f))}
                  {button("Убрать из избранного", () =>
                    actions.favorites.toggle(f),
                  )}
                </View>
              ))
            ) : (
              <Text style={{ color }}>Добавьте город на вкладке «Погода»</Text>
            )}
          </>
        )}
        {tab === 5 && (
          <>
            {title("Оформление")}
            {button(
              dark ? "Включить светлую тему" : "Включить тёмную тему",
              () => actions.settings.change({ theme: dark ? "light" : "dark" }),
            )}
            {button("Температура · °" + units, () =>
              actions.settings.change({ units: units === "C" ? "F" : "C" }),
            )}
            {title("Данные на устройстве")}
            <Text style={{ color }}>
              Поездки · {trips.length} Избранное · {favorites.length} История ·{" "}
              {history.length}
            </Text>
            {button("Очистить кэш погоды", () =>
              Alert.alert(
                "Удалить прогнозы?",
                "Поездки и избранное сохранятся",
                [
                  { text: "Отмена" },
                  {
                    text: "Очистить",
                    onPress: () => {
                      void w.clear();
                      go(0);
                    },
                  },
                ],
              ),
            )}
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function makeSequence() {
  let n = 0;
  return { next: () => ++n, isCurrent: (value: number) => value === n };
}
