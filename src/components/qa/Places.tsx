import { useEffect, useState } from "react";
import { View, ScrollView, TextInput, Keyboard } from "react-native";
import {
  Clock3,
  ChevronRight,
  MapPin,
  Heart,
  Search,
  ArrowRight,
  X,
  History,
} from "lucide-react-native";
import { LinearGradient } from "expo-linear-gradient";
import { City, Cache } from "../../types/local";
import { Search as CitySearch } from "../../services/workspace";
import { forecast, cityId } from "../../services/storage";
import { WeatherIcon, stamp } from "../WeatherStatus";
import { cityTitle, condition, degrees, sky, Units } from "./forecast";
import {
  Glass,
  Label,
  Section,
  IconButton,
  Tap,
  Action,
  row,
  fill,
  useTone,
  accent,
} from "./Glass";

const cities: City[] = [
  { name: "Алматы", latitude: 43.2389, longitude: 76.8897 },
  { name: "Астана", latitude: 51.1694, longitude: 71.4491 },
];
export function Places({
  history,
  clear,
  select,
  search,
  online,
  planning,
}: {
  history: City[];
  clear: () => void;
  select: (city: City) => void;
  search: CitySearch;
  online: boolean | null;
  planning: boolean;
}) {
  const t = useTone();
  const [query, type] = useState(""),
    [found, results] = useState<City[]>([]),
    [message, info] = useState("");
  const [sequence] = useState(() => {
    let n = 0;
    return { next: () => ++n, isCurrent: (value: number) => value === n };
  });
  function change(value: string) {
    sequence.next();
    type(value);
    results([]);
    info("");
  }
  async function find() {
    Keyboard.dismiss();
    const id = sequence.next();
    results([]);
    if (query.trim().length < 2) {
      info("Введите минимум две буквы");
      return;
    }
    if (online === false) {
      info("Нет сети. Выберите город из истории.");
      return;
    }
    info("Ищем…");
    try {
      const rows = await search(query);
      if (sequence.isCurrent(id)) {
        results(rows);
        info(rows.length ? "" : "Город не найден");
      }
    } catch {
      if (sequence.isCurrent(id))
        info("Не удалось загрузить города. Повторите поиск.");
    }
  }
  function list(rows: City[], recent = false) {
    const Icon = recent ? Clock3 : MapPin;
    return rows.map((c, i) => (
      <Tap key={cityId(c) + i} label={c.name} onPress={() => select(c)}>
        <View
          style={[
            row,
            {
              paddingVertical: 13,
              borderTopWidth: i ? 1 : 0,
              borderColor: t.line,
            },
          ]}
        >
          <Icon size={18} color={t.sub} />
          <Label style={fill}>{c.name}</Label>
          <ChevronRight size={17} color={t.sub} />
        </View>
      </Tap>
    ));
  }
  return (
    <>
      {planning && <Label>Выберите город для поездки</Label>}
      <Glass style={{ ...row, gap: 6, padding: 6, paddingLeft: 15 }}>
        <Search size={20} color={t.sub} />
        <TextInput
          style={[fill, { padding: 6, fontSize: 16, color: t.ink }]}
          placeholderTextColor={t.muted}
          keyboardAppearance={t.dark ? "dark" : "light"}
          selectionColor={accent}
          accessibilityLabel="Название города"
          value={query}
          onChangeText={change}
          placeholder="Название города"
          returnKeyType="search"
          onSubmitEditing={find}
        />
        {!!query && (
          <IconButton
            bare
            icon={X}
            label="Очистить запрос"
            onPress={() => change("")}
          />
        )}
        <Action label="Найти" icon={ArrowRight} compact onPress={find} />
      </Glass>
      {!!message && <Label soft>{message}</Label>}
      {!!found.length && (
        <Glass style={{ paddingVertical: 5 }}>{list(found)}</Glass>
      )}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8 }}
      >
        {cities.map((c) => (
          <Tap key={c.name} label={c.name} onPress={() => select(c)}>
            <View
              style={[
                row,
                {
                  paddingHorizontal: 15,
                  paddingVertical: 11,
                  borderRadius: 22,
                  backgroundColor: t.glass,
                },
              ]}
            >
              <MapPin size={15} color={t.accent} />
              <Label>{c.name}</Label>
            </View>
          </Tap>
        ))}
      </ScrollView>
      <Glass style={{ paddingVertical: 9 }}>
        <Section
          title="Недавние"
          icon={History}
          action={
            history.length ? (
              <Tap label="Очистить историю" onPress={clear}>
                <Label style={{ color: t.accent, fontSize: 13 }}>
                  Очистить
                </Label>
              </Tap>
            ) : (
              <View style={{ height: 40 }} />
            )
          }
        />
        {history.length ? (
          list(history, true)
        ) : (
          <Label soft style={{ marginBottom: 10 }}>
            Здесь появятся выбранные города
          </Label>
        )}
      </Glass>
    </>
  );
}
export function Favorite({
  city,
  select,
  toggle,
  units,
  live,
  copy,
}: {
  copy?: {
    title: string; detail: string; remove: string;
    condition: (code: number) => string;
    summary: (value: Cache | null | undefined, now: number, live: boolean) => string;
  };
  city: City;
  select: () => void;
  toggle: () => void;
  units: Units;
  live?: Cache | null;
}) {
  const t = useTone();
  const [cached, set] = useState<Cache | null>(null);
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    let active = true;
    void forecast(city)
      .read()
      .then(
        (x) => {
          if (active) set(x);
        },
        () => {
          if (active) set(null);
        },
      );
    const timer = setInterval(() => tick(Date.now()), 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [city]);
  const isLive = live && cityId(city) === cityId(live.city);
  const v = isLive ? live : cached;
  const current = v?.data.current;
  const cool = ["snow", "rain", "storm"].includes(sky(current?.code));
  return (
    <Glass style={{ padding: 0 }}>
      <LinearGradient
        style={{ ...row, paddingHorizontal: 17, paddingVertical: 16 }}
        colors={copy ? ["#FFFFFF00", "#FFFFFF00"] : [cool ? "#657DBD55" : "#FF6D2944", t.well]}
        start={{ x: 0, y: 0.2 }}
        end={{ x: 1, y: 0.9 }}
      >
        <Tap style={fill} label={city.name} onPress={select}>
          <View style={row}>
            <View style={{ ...fill, gap: 5 }}>
              <Label lines={2} style={{ fontSize: 22, fontWeight: "600" }}>
                {copy?.title ?? cityTitle(city)}
              </Label>
              {copy && <Label soft>{copy.detail}</Label>}
              {current && <Label>{copy?.condition(current.code) ?? condition(current.code)}</Label>}
              <Label soft style={{ fontSize: 12 }}>
                {copy ? copy.summary(v, now, !!isLive) : v
                  ? (isLive ? "Прогноз · " : "Из памяти · ") + stamp(v, now)
                  : "Нет сохранённого прогноза"}
              </Label>
            </View>
            {current && (
              <View style={{ alignItems: "center", gap: 3 }}>
                <WeatherIcon
                  code={current.code}
                  description={copy?.condition(current.code)}
                  isDay={current.isDay}
                  size={27}
                />
                <Label style={{ fontSize: 28 }}>
                  {degrees(current.temp, units)}
                </Label>
              </View>
            )}
          </View>
        </Tap>
        <IconButton
          icon={Heart}
          on
          label={copy?.remove ?? "Убрать из избранного " + city.name}
          onPress={toggle}
        />
      </LinearGradient>
    </Glass>
  );
}
