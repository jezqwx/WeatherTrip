import { type ComponentRef, useEffect, useRef, useState } from "react";
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  View,
  useWindowDimensions,
} from "react-native";
import { BlurTargetView, BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  CloudSun,
  Search as SearchIcon,
  BriefcaseBusiness,
  Luggage,
  Heart,
  Settings2,
  ChevronDown,
  LocateFixed,
  ChevronLeft,
  Moon,
  Thermometer,
  MapPin,
  HardDrive,
  Trash2,
  ChevronRight,
  WifiOff,
  Navigation,
} from "lucide-react-native";
import { City, Local } from "../types/local";
import { useLocal } from "../hooks/useLocal";
import { useWeather } from "../hooks/useWeather";
import { Loader } from "../services/offline";
import { Search } from "../services/workspace";
import { cityId } from "../services/storage";
import { WeatherStatus } from "../components/WeatherStatus";
import {
  Action,
  Atmosphere,
  Fade,
  Glass,
  IconButton,
  Label,
  Mode,
  Section,
  Tap,
  useTone,
  row,
  fill,
  accent,
} from "../components/qa/Glass";
import { cityTitle } from "../components/qa/forecast";
import { Plans, Packing, useJourney } from "../components/qa/Travel";
import { Places, Favorite } from "../components/qa/Places";

const tabs = [
  ["Погода", CloudSun],
  ["Поиск", SearchIcon],
  ["Поездки", BriefcaseBusiness],
  ["Багаж", Luggage],
  ["Избранное", Heart],
] as const;
type Props = ReturnType<typeof useLocal> & {
  data: Local;
  loader: Loader;
  search: Search;
};
export function Checks(props: Props) {
  return (
    <Mode.Provider value={props.data.settings.theme === "dark"}>
      <Dashboard {...props} />
    </Mode.Provider>
  );
}
function Dashboard({ data, actions, status, retry, loader, search }: Props) {
  const t = useTone();
  const {
    selected: city,
    history,
    trips,
    favorites,
    settings: { units, theme },
  } = data;
  const w = useWeather(city, !!data.autoLocation, actions.home.select, loader);
  const [tab, setTab] = useState(0),
    [previous, back] = useState(0),
    [planning, plan] = useState(false);
  const { top, bottom, left, right } = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const compact = width - left - right < 365;
  const navGap = Math.max(bottom, 10);
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const start = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow",
      () => setTyping(true),
    );
    const end = Keyboard.addListener("keyboardDidHide", () => setTyping(false));
    return () => {
      start.remove();
      end.remove();
    };
  }, []);
  const target = useRef<ComponentRef<typeof View>>(null);
  const journey = useJourney(trips, city, actions, () => go(3));
  function go(n: number) {
    Keyboard.dismiss();
    if (n === 5) back(tab);
    plan(false);
    setTab(n);
  }
  function select(c: City) {
    if (planning && journey.form) {
      journey.setForm({ ...journey.form, destination: c });
      go(2);
    } else {
      w.manual(c);
      go(0);
    }
  }
  const settings = tab === 5;
  const active = city && favorites.some((x) => cityId(x) === cityId(city));
  const navInset = Math.max(left, right, compact ? 8 : 15);
  const gps = () => {
    if (!w.busy) void w.detect();
  };
  const notice =
    w.notice && w.notice !== "Местоположение определено" && !w.busy;
  const onCacheClear = () =>
    Alert.alert("Удалить прогнозы?", "Поездки и избранное сохранятся", [
      { text: "Отмена", style: "cancel" },
      {
        text: "Очистить",
        style: "destructive",
        onPress: () => {
          void w.clear();
          go(0);
        },
      },
    ]);
  return (
    <View style={[fill, { backgroundColor: t.canvas }]}>
      <StatusBar style={t.dark ? "light" : "dark"} />
      <Atmosphere
        code={tab === 0 ? w.report?.value?.data.current.code : undefined}
      />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={fill}
      >
        <BlurTargetView ref={target} style={fill}>
          <View
            style={[
              fill,
              {
                paddingTop: top + 6,
                paddingLeft: left,
                paddingRight: right,
                width: "100%",
                maxWidth: 680,
                alignSelf: "center",
              },
            ]}
          >
            <View
              style={[
                row,
                {
                  paddingHorizontal: compact ? 13 : 19,
                  gap: 8,
                  paddingBottom: 6,
                },
              ]}
            >
              {settings && (
                <IconButton
                  label="Назад"
                  icon={ChevronLeft}
                  onPress={() => go(previous)}
                />
              )}
              {tab === 0 ? (
                <>
                  <IconButton
                    label="Моя геопозиция"
                    icon={LocateFixed}
                    onPress={gps}
                  />
                  <Tap label="Выбрать город" onPress={() => go(1)} style={fill}>
                    <View style={[row, { justifyContent: "center", gap: 4 }]}>
                      <Label
                        lines={2}
                        style={{
                          fontSize: 20,
                          fontWeight: "600",
                          textAlign: "center",
                          flexShrink: 1,
                        }}
                      >
                        {city ? cityTitle(city) : "Выбрать город"}
                      </Label>
                      <ChevronDown color={t.ink} size={17} />
                    </View>
                  </Tap>
                </>
              ) : (
                <Label
                  style={[
                    fill,
                    { fontWeight: "600", fontSize: 25, letterSpacing: -0.55 },
                  ]}
                >
                  {settings ? "Настройки" : tabs[tab][0]}
                </Label>
              )}
              {!settings && (
                <IconButton
                  label="Настройки"
                  icon={Settings2}
                  onPress={() => go(5)}
                />
              )}
            </View>
            <ScrollView
              key={tab}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{
                paddingHorizontal: compact ? 12 : 17,
                paddingTop: tab ? 12 : 0,
                paddingBottom: typing ? 28 : navGap + 105,
              }}
            >
              <Fade style={{ gap: tab ? 14 : 11 }}>
                {w.online === false && (
                  <View
                    style={[
                      row,
                      {
                        alignSelf: "center",
                        paddingHorizontal: 12,
                        paddingVertical: 5,
                        backgroundColor: t.glass,
                        borderRadius: 15,
                      },
                    ]}
                  >
                    <WifiOff size={14} color={t.accent} />
                    <Label style={{ fontSize: 13 }}>Офлайн</Label>
                  </View>
                )}
                {status === "Ошибка записи" && (
                  <Tap label="Повторить сохранение" onPress={retry}>
                    <Label style={{ textAlign: "center", color: t.accent }}>
                      Ошибка записи · Повторить
                    </Label>
                  </Tap>
                )}
                {tab === 0 && (
                  <>
                    {notice && (
                      <Tap
                        label="Проверить настройки GPS"
                        onPress={() => go(5)}
                      >
                        <Glass style={{ ...row, padding: 12 }}>
                          <Label style={[fill, { fontSize: 13 }]}>
                            {w.notice}
                          </Label>
                          <ChevronRight size={16} color={t.ink} />
                        </Glass>
                      </Tap>
                    )}
                    {w.busy && city && (
                      <Label style={{ textAlign: "center" }}>
                        Определяем город…
                      </Label>
                    )}
                    <WeatherStatus
                      key={city ? cityId(city) : "none"}
                      selected={!!city}
                      report={w.report}
                      online={w.online}
                      units={units}
                      retry={w.retry}
                      favorite={!!active}
                      toggleFavorite={
                        city ? () => actions.favorites.toggle(city) : undefined
                      }
                      search={() => go(1)}
                      busy={w.busy}
                    />
                  </>
                )}
                {tab === 1 && (
                  <Places
                    history={history}
                    clear={actions.search.clear}
                    online={w.online}
                    search={search}
                    select={select}
                    planning={planning}
                  />
                )}
                {tab === 2 && (
                  <Plans
                    j={journey}
                    search={() => {
                      go(1);
                      plan(true);
                    }}
                  />
                )}
                {tab === 3 && (
                  <Packing
                    j={journey}
                    create={() => {
                      journey.draft();
                      go(2);
                    }}
                  />
                )}
                {tab === 4 &&
                  (favorites.length ? (
                    favorites.map((c) => (
                      <Favorite
                        key={cityId(c)}
                        city={c}
                        select={() => select(c)}
                        toggle={() => actions.favorites.toggle(c)}
                        units={units}
                        live={w.report?.value}
                      />
                    ))
                  ) : (
                    <Glass style={{ gap: 15 }}>
                      <Section icon={Heart} title="Любимые города" />
                      <Label soft>
                        Нажмите на сердце под температурой, чтобы сохранить
                        город здесь.
                      </Label>
                      <Action
                        icon={SearchIcon}
                        label="Выбрать город"
                        onPress={() => go(1)}
                      />
                    </Glass>
                  ))}
                {settings && (
                  <>
                    <Glass style={{ gap: 15 }}>
                      <View style={row}>
                        <Moon size={19} color={t.accent} />
                        <Label style={fill}>Тёмная тема</Label>
                        <Switch
                          accessibilityLabel="Тёмная тема"
                          value={theme === "dark"}
                          thumbColor="#FFFFFF"
                          trackColor={{ true: accent, false: "#A79F9A" }}
                          onValueChange={(dark) =>
                            actions.settings.change({
                              theme: dark ? "dark" : "light",
                            })
                          }
                        />
                      </View>
                      <View style={{ height: 1, backgroundColor: t.line }} />
                      <View style={row}>
                        <Thermometer size={19} color={t.accent} />
                        <Label style={fill}>Температура</Label>
                        <View
                          style={{
                            flexDirection: "row",
                            borderRadius: 17,
                            backgroundColor: t.well,
                          }}
                        >
                          {(["C", "F"] as const).map((unit) => (
                            <Tap
                              label={"°" + unit}
                              key={unit}
                              selected={unit === units}
                              onPress={() =>
                                actions.settings.change({ units: unit })
                              }
                            >
                              <View
                                style={{
                                  overflow: "hidden",
                                  backgroundColor:
                                    units === unit ? accent : "transparent",
                                  width: 46,
                                  borderRadius: 15,
                                  paddingVertical: 9,
                                }}
                              >
                                <Label
                                  style={{
                                    fontWeight: "600",
                                    textAlign: "center",
                                    color: units === unit ? "#291605" : t.ink,
                                  }}
                                >
                                  °{unit}
                                </Label>
                              </View>
                            </Tap>
                          ))}
                        </View>
                      </View>
                    </Glass>
                    <Glass style={{ gap: 10 }}>
                      <Section title="Геолокация" icon={Navigation} />
                      <Label soft>
                        {data.autoLocation
                          ? "Текущая геопозиция"
                          : "Ручной выбор"}
                        {city ? " · " + cityTitle(city) : ""}
                      </Label>
                      {city && (
                        <Label soft style={{ fontSize: 13 }}>
                          {city.latitude.toFixed(4)},{" "}
                          {city.longitude.toFixed(4)}
                        </Label>
                      )}
                      {!!w.notice && <Label soft>{w.notice}</Label>}
                      <Tap
                        label="Моя геопозиция"
                        onPress={() => {
                          gps();
                          go(0);
                        }}
                      >
                        <View style={row}>
                          <LocateFixed size={19} color={t.ink} />
                          <Label style={fill}>Моя геопозиция</Label>
                          <ChevronRight size={18} color={t.sub} />
                        </View>
                      </Tap>
                      <Tap
                        label="Доступ к GPS"
                        onPress={() => void w.openSettings()}
                      >
                        <View style={row}>
                          <MapPin size={19} color={t.ink} />
                          <Label style={fill}>Доступ к GPS</Label>
                          <ChevronRight size={18} color={t.sub} />
                        </View>
                      </Tap>
                    </Glass>
                    <Glass style={{ gap: 10 }}>
                      <Section title="Данные на устройстве" icon={HardDrive} />
                      <Label soft style={{ fontSize: 13 }}>
                        {status} · Open-Meteo
                      </Label>
                      <View style={row}>
                        {[
                          ["Поездки", trips.length],
                          ["Избранное", favorites.length],
                          ["История", history.length],
                        ].map(([name, count]) => (
                          <View key={name} style={{ ...fill, gap: 4 }}>
                            <Label style={{ fontSize: 21, fontWeight: "600" }}>
                              {count}
                            </Label>
                            <Label soft style={{ fontSize: 12 }}>
                              {name}
                            </Label>
                          </View>
                        ))}
                      </View>
                      <Tap onPress={onCacheClear} label="Очистить кэш погоды">
                        <View style={row}>
                          <Trash2 color={t.accent} size={19} />
                          <Label style={{ color: t.accent }}>
                            Очистить кэш погоды
                          </Label>
                        </View>
                      </Tap>
                    </Glass>
                  </>
                )}
              </Fade>
            </ScrollView>
          </View>
        </BlurTargetView>
      </KeyboardAvoidingView>
      {!typing && (
        <>
          <LinearGradient
            pointerEvents="none"
            colors={
              t.dark
                ? ["#16131600", "#161316DF", "#161316"]
                : ["#FAF2EB00", "#FAF2EBDF", "#FAF2EB"]
            }
            locations={[0, 0.65, 1]}
            style={{
              position: "absolute",
              bottom: 0,
              height: navGap + 87,
              width: "100%",
            }}
          />
          <View
            style={{
              position: "absolute",
              bottom: navGap,
              left: navInset,
              right: navInset,
              alignItems: "center",
            }}
          >
            <View
              style={{
                width: "100%",
                maxWidth: 540,
                shadowColor: "#170803",
                shadowOpacity: 0.28,
                shadowRadius: 18,
                shadowOffset: { width: 0, height: 7 },
                borderRadius: 33,
              }}
            >
              <BlurView
                blurTarget={target}
                blurMethod="dimezisBlurViewSdk31Plus"
                tint={t.dark ? "dark" : "light"}
                intensity={70}
                style={{
                  borderWidth: StyleSheet.hairlineWidth,
                  borderColor: t.dark ? "#FFFFFF50" : t.line,
                  borderRadius: 33,
                  overflow: "hidden",
                }}
              >
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    backgroundColor: t.dark ? "#201B1DAB" : "#FFF8F0C0",
                    paddingHorizontal: 4,
                    paddingVertical: 5,
                  }}
                >
                  {tabs.map(([name, Icon], i) => {
                    const selected = tab === i;
                    return (
                      <Tap
                        label={name}
                        key={name}
                        role="tab"
                        selected={selected}
                        style={[
                          fill,
                          i === 4 && (compact || fontScale > 1.05)
                            ? { flex: 1.23 }
                            : null,
                        ]}
                        onPress={() => go(i)}
                      >
                        <View
                          style={{
                            alignItems: "center",
                            justifyContent: "center",
                            gap: 4,
                            minHeight: 54,
                          }}
                        >
                          <View
                            style={{
                              width: 46,
                              height: 28,
                              overflow: "hidden",
                              borderRadius: 15,

                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            {selected && (
                              <LinearGradient
                                style={[
                                  StyleSheet.absoluteFill,
                                  { borderRadius: 15 },
                                ]}
                                colors={["#FFAB59", accent]}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 0.85 }}
                              />
                            )}
                            <Icon
                              color={selected ? "#281404" : t.sub}
                              size={21}
                              strokeWidth={selected ? 2.1 : 1.7}
                            />
                          </View>
                          <Label
                            lines={1}
                            style={{
                              width: "100%",
                              textAlign: "center",
                              fontSize: compact ? 10 : 11,
                              fontWeight: selected ? "600" : "400",
                              color: selected ? t.accent : t.sub,
                            }}
                          >
                            {name}
                          </Label>
                        </View>
                      </Tap>
                    );
                  })}
                </View>
              </BlurView>
            </View>
          </View>
        </>
      )}
    </View>
  );
}
