import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  View,
  Text,
  useWindowDimensions,
} from "react-native";
import {
  CalendarDays,
  Clock3,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSun,
  CloudMoon,
  Moon,
  CloudSnow,
  Sun,
  CloudOff,
  Heart,
  RefreshCw,
  ArrowUp,
  ArrowDown,
  MapPin,
  Search,
  WifiOff,
} from "lucide-react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Report, stale } from "../services/offline";
import { Cache, Forecast } from "../types/local";
import {
  Action,
  Fade,
  Glass,
  IconButton,
  Label,
  Section,
  fill,
  row,
  useTone,
} from "./qa/Glass";
import {
  cityClock,
  condition,
  dayTitle,
  degrees,
  rangeBar,
  shortDate,
  timeLabel,
  Units,
  sky,
} from "./qa/forecast";
type Props = {
  online: boolean | null;
  report?: Report;
  selected: boolean;
  retry: () => void;
  units?: Units;
  favorite?: boolean;
  toggleFavorite?: () => void;
  search?: () => void;
  busy?: boolean;
};
export function temperature(n: number, unit: Units) {
  return degrees(n, unit) + unit;
}
const weatherIcons = {
  snow: CloudSnow,
  storm: CloudLightning,
  rain: CloudRain,
  cloud: Cloud,
  clear: Sun,
  ambient: Cloud,
};
export function WeatherIcon({
  code,
  size = 23,
  isDay,
}: {
  code: number;
  size?: number;
  isDay?: boolean;
}) {
  const t = useTone();
  const Icon =
    isDay === false && code === 0
      ? Moon
      : isDay === false && (code === 1 || code === 2)
        ? CloudMoon
        : code === 45 || code === 48
          ? CloudFog
          : code === 1 || code === 2
            ? CloudSun
            : code >= 51 && code < 60
              ? CloudDrizzle
              : weatherIcons[sky(code)];
  const cool = ["snow", "rain"].includes(sky(code));
  return (
    <Icon
      size={size}
      accessibilityLabel={condition(code)}
      strokeWidth={1.65}
      color={
        cool ? (t.dark ? "#B9D6FF" : "#315885") : code === 3 ? t.ink : t.accent
      }
    />
  );
}
export function stamp(cache: Cache, now: number) {
  const date = new Date(cache.updated);
  return (
    (stale(cache.updated, now)
      ? "Устарел · " +
        date.toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit" }) +
        " · "
      : "") + timeLabel(cache.updated)
  );
}
export function WeatherStatus({
  online,
  report,
  selected,
  retry,
  units = "C",
  favorite,
  toggleFavorite,
  search,
  busy,
}: Props) {
  const t = useTone();
  const [now, tick] = useState(Date.now);
  const updated = report?.value?.updated;
  useEffect(() => {
    const initial = setTimeout(() => tick(Date.now()), 0);
    const timer = setInterval(() => tick(Date.now()), 30000);
    return () => {
      clearTimeout(initial);
      clearInterval(timer);
    };
  }, [updated]);
  const v = report?.value;
  if (!v) {
    const waiting = busy || (selected && !report);
    return (
      <Fade style={{ alignItems: "center", gap: 16, paddingVertical: 40 }}>
        {waiting ? (
          <ActivityIndicator size="large" color={t.accent} />
        ) : selected ? (
          <CloudOff size={54} color={t.ink} strokeWidth={1.3} />
        ) : (
          <MapPin size={54} color={t.ink} strokeWidth={1.3} />
        )}
        <Label style={{ fontWeight: "500", fontSize: 26, textAlign: "center" }}>
          {waiting
            ? busy
              ? "Определяем город…"
              : "Загружаем прогноз…"
            : selected
              ? "Нет сохранённого прогноза"
              : "Где вы сейчас?"}
        </Label>
        <Label
          soft
          style={{ textAlign: "center", maxWidth: 295, lineHeight: 21 }}
        >
          {report?.warning ||
            (!waiting
              ? "Выберите город, чтобы увидеть погоду и начать планировать поездку."
              : "")}
        </Label>
        {selected && online && !waiting && (
          <Action icon={RefreshCw} label="Повторить запрос" onPress={retry} />
        )}
        {search && (
          <Action icon={Search} label="Выбрать город" onPress={search} />
        )}
      </Fade>
    );
  }
  const data = v.data;
  const current = data.current;
  const highLow = data.daily.find((d) => d.time === current.time.slice(0, 10));
  const local = cityClock(current, v.updated, now);
  const old = stale(v.updated, now);
  const failed = online && report?.source === "cache" && !report.refreshing;
  return (
    <>
      <Fade
        style={{
          alignItems: "center",
          gap: 5,
          paddingTop: 3,
          paddingBottom: 2,
        }}
      >
        <Text
          adjustsFontSizeToFit
          numberOfLines={1}
          maxFontSizeMultiplier={1.25}
          style={{
            fontSize: 104,
            fontWeight: "300",
            letterSpacing: -5,
            color: t.ink,
            lineHeight: 111,
            paddingHorizontal: 8,
            fontVariant: ["tabular-nums"],
          }}
        >
          {degrees(current.temp, units)}
        </Text>
        <View style={row}>
          <WeatherIcon code={current.code} isDay={current.isDay} size={27} />
          <Label
            lines={1}
            style={{
              fontSize: 20,
              fontWeight: "500",
              flexShrink: 1,
              textAlign: "center",
            }}
          >
            {condition(current.code)}
          </Label>
        </View>
        {highLow && (
          <View style={[row, { gap: 5, marginTop: 3 }]}>
            <ArrowDown size={14} color={t.sub} />
            <Label soft>{degrees(highLow.min, units)}</Label>
            <View
              style={{
                width: 1,
                height: 13,
                backgroundColor: t.line,
                marginHorizontal: 6,
              }}
            />
            <ArrowUp size={14} color={t.sub} />
            <Label soft>{degrees(highLow.max, units)}</Label>
            <Label soft style={{ fontSize: 13 }}>
              {" "}
              · °{units}
            </Label>
          </View>
        )}
        <View style={[row, { marginTop: 6, gap: 13 }]}>
          {toggleFavorite && (
            <IconButton
              label={favorite ? "Удалить из избранного" : "В избранное"}
              icon={Heart}
              onPress={toggleFavorite}
              on={favorite}
            />
          )}
          <View style={[row, { flexShrink: 1, gap: 6, paddingHorizontal: 9 }]}>
            {report?.refreshing ? (
              <ActivityIndicator color={t.ink} size="small" />
            ) : online === false ? (
              <WifiOff size={14} color={t.accent} />
            ) : (
              <View
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: 3,
                  backgroundColor:
                    old || failed ? t.accent : t.dark ? "#9CE4BC" : "#14643E",
                }}
              />
            )}
            <Label style={{ fontSize: 13, textAlign: "center", flexShrink: 1 }}>
              {report?.source === "cache" ? "Из памяти" : "Обновлено"} ·{" "}
              {stamp(v, now)}
            </Label>
          </View>
          <IconButton
            label={failed ? "Повторить запрос" : "Обновить"}
            icon={RefreshCw}
            onPress={retry}
          />
        </View>
        {report?.warning && !report.refreshing && (
          <Label soft style={{ fontSize: 13, textAlign: "center" }}>
            {report.warning}
          </Label>
        )}
      </Fade>
      <Hourly data={data} units={units} local={local} />
      <Weekly data={data} units={units} local={local} />
    </>
  );
}
function Hourly({
  data,
  units,
  local,
}: {
  data: Forecast;
  units: Units;
  local: string;
}) {
  const t = useTone();
  const rows = data.hourly.filter(
    (h) => h.time.slice(0, 13) >= data.current.time.slice(0, 13),
  );
  if (!rows.length) return null;
  return (
    <Glass style={{ padding: 0 }}>
      <View style={{ paddingHorizontal: 17, paddingTop: 15 }}>
        <Section
          title="По часам"
          icon={Clock3}
          action={
            <Label soft style={{ fontSize: 12 }}>
              Местное время
            </Label>
          }
        />
      </View>
      <FlatList
        data={rows}
        horizontal
        initialNumToRender={9}
        windowSize={4}
        maxToRenderPerBatch={7}
        keyExtractor={(h) => h.time}
        key={data.current.time}
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        contentContainerStyle={{ padding: 10, gap: 3 }}
        renderItem={({ item: h, index: i }) => {
          const date = h.time.slice(0, 10);
          const split = i
            ? date !== rows[i - 1].time.slice(0, 10)
            : date !== local.slice(0, 10);
          const active = h.time.slice(0, 13) === local.slice(0, 13);
          return (
            <View key={h.time} style={[row, { gap: 0 }]}>
              {split && (
                <View
                  style={{ alignItems: "center", gap: 5, paddingHorizontal: 5 }}
                >
                  <View
                    style={{ height: 22, width: 1, backgroundColor: t.line }}
                  />
                  <Label soft style={{ fontSize: 11 }}>
                    {shortDate(date)}
                  </Label>
                  <View
                    style={{ height: 22, width: 1, backgroundColor: t.line }}
                  />
                </View>
              )}
              <View
                style={{
                  alignItems: "center",
                  gap: 7,
                  paddingVertical: 8,
                  minWidth: 56,
                  paddingHorizontal: 6,
                  borderRadius: 19,
                  backgroundColor: active
                    ? t.dark
                      ? "#FF853729"
                      : "#FF853741"
                    : "transparent",
                  borderWidth: 1,
                  borderColor: active ? "#FF994666" : "transparent",
                }}
              >
                <Label
                  style={{ fontSize: 13, color: active ? t.accent : t.sub }}
                >
                  {h.time.slice(11, 16)}
                </Label>
                <WeatherIcon code={h.code} isDay={h.isDay} size={22} />
                <Label style={{ fontWeight: "600", fontSize: 16 }}>
                  {degrees(h.temp, units)}
                </Label>
              </View>
            </View>
          );
        }}
      />
    </Glass>
  );
}
function Weekly({
  data,
  units,
  local,
}: {
  data: Forecast;
  units: Units;
  local: string;
}) {
  const t = useTone();
  const { fontScale } = useWindowDimensions();
  const low = Math.min(...data.daily.map((d) => d.min)),
    high = Math.max(...data.daily.map((d) => d.max));
  return (
    <Glass style={{ paddingBottom: 7 }}>
      <Section title="На 7 дней" icon={CalendarDays} />
      <View style={{ marginTop: 10 }}>
        {data.daily.map((d, i) => {
          const { size, start } = rangeBar(d.min, d.max, low, high);
          return (
            <View
              key={d.time}
              style={[
                row,
                {
                  gap: 6,
                  minHeight: 38,
                  paddingVertical: 6,
                  borderTopWidth: i ? 1 : 0,
                  borderColor: t.line,
                },
              ]}
            >
              <Label
                lines={1}
                style={{
                  width: fontScale > 1.08 ? "30%" : "25%",
                  fontWeight: "500",
                  fontSize: 14,
                }}
              >
                {dayTitle(d.time, local)}
              </Label>
              <WeatherIcon code={d.code} size={21} />
              <Label
                soft
                style={{
                  minWidth: 43,
                  textAlign: "right",
                  fontVariant: ["tabular-nums"],
                  fontSize: 14,
                }}
              >
                {degrees(d.min, units)}
              </Label>
              <View
                style={[
                  fill,
                  {
                    height: 5,
                    marginHorizontal: 4,
                    borderRadius: 4,
                    backgroundColor: t.line,
                  },
                ]}
              >
                <LinearGradient
                  colors={["#FFC36F", "#FF6D29"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={{
                    marginLeft: `${start * 100}%`,
                    width: `${size * 100}%`,
                    height: 5,
                    borderRadius: 5,
                  }}
                />
              </View>
              <Label
                style={{
                  minWidth: 38,
                  fontWeight: "500",
                  fontSize: 14,
                  fontVariant: ["tabular-nums"],
                }}
              >
                {degrees(d.max, units)}
              </Label>
            </View>
          );
        })}
      </View>
    </Glass>
  );
}
