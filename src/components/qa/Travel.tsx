import { useEffect, useState } from "react";
import { Animated, View, ScrollView, Alert, Keyboard } from "react-native";
import {
  Check,
  Plus,
  Pencil,
  Trash2,
  CalendarDays,
  ChevronRight,
  Luggage,
  MapPin,
  X,
  BriefcaseBusiness,
} from "lucide-react-native";
import Svg, { Defs, LinearGradient, Stop, Circle } from "react-native-svg";
import { progress, screens } from "../../services/workspace";
import { Trip, Item, City, dateOnly } from "../../types/local";
import {
  Action,
  Glass,
  Field,
  IconButton,
  Label,
  Section,
  Tap,
  useTone,
  fill,
  row,
  accent,
  Fade,
} from "./Glass";
import { cityTitle, shortDate } from "./forecast";
type Actions = ReturnType<typeof screens>;
const today = () =>
  new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
const uid = () =>
  Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
function dates(trip: Trip) {
  const start = shortDate(trip.start),
    end = shortDate(trip.end);
  return (
    (trip.start === trip.end
      ? start
      : start +
        (trip.start.slice(0, 4) !== trip.end.slice(0, 4)
          ? " " + trip.start.slice(0, 4)
          : "") +
        " — " +
        end) +
    " " +
    trip.end.slice(0, 4)
  );
}
const Arc = Animated.createAnimatedComponent(Circle);
export function Ring({ percent }: { percent: number }) {
  const [offset] = useState(() => new Animated.Value(100));
  const t = useTone();
  useEffect(() => {
    const anim = Animated.timing(offset, {
      toValue: 100 - percent,
      duration: 400,
      useNativeDriver: false,
    });
    anim.start();
    return () => anim.stop();
  }, [percent, offset]);
  const length = 2 * Math.PI * 51;
  return (
    <View
      style={{
        width: 118,
        height: 118,
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <Svg
        width={118}
        height={118}
        style={{ position: "absolute", transform: [{ rotate: "-90deg" }] }}
      >
        <Defs>
          <LinearGradient id="progress" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0" stopColor={t.mood ? t.active : "#FF5422"} />
            <Stop offset="60%" stopColor={t.mood ? t.accent : "#FFA334"} />
            <Stop offset="1" stopColor={t.mood ? (t.dark ? t.palette.glow : t.active) : "#FFE2B6"} />
          </LinearGradient>
        </Defs>
        <Circle
          cx={59}
          cy={59}
          r={51}
          stroke={t.line}
          strokeWidth={9}
          fill="none"
        />
        <Arc
          cx={59}
          cy={59}
          r={51}
          stroke="url(#progress)"
          strokeWidth={9}
          strokeLinecap={percent ? "round" : "butt"}
          strokeDasharray={[length, length]}
          strokeDashoffset={offset.interpolate({
            inputRange: [0, 100],
            outputRange: [0, length],
          })}
          fill="none"
        />
      </Svg>
      <Label style={{ fontWeight: "600", fontSize: 24 }}>{percent}%</Label>
    </View>
  );
}
export function dateField(raw: string) {
  const s = raw.replace(/\D/g, "").slice(0, 8);
  return (
    s.slice(0, 4) +
    (s.length > 4 ? "-" + s.slice(4, 6) : "") +
    (s.length > 6 ? "-" + s.slice(6) : "")
  );
}
export function useJourney(
  trips: Trip[],
  city: City | null,
  actions: Actions,
  openBag: () => void,
) {
  const [id, pick] = useState(trips[0]?.id);
  const trip = trips.find((x) => x.id === id) ?? trips[0];
  const [form, setForm] = useState<{
    editId?: string;
    start: string;
    end: string;
    notes: string;
    destination: City | null;
  }>();
  const [name, rename] = useState(""),
    [editing, edit] = useState<string>();
  function reset() {
    rename("");
    edit(undefined);
  }
  function choose(next: Trip) {
    pick(next.id);
    reset();
  }
  function draft(t?: Trip) {
    setForm({
      editId: t?.id,
      start: t?.start ?? today(),
      end: t?.end ?? today(),
      notes: t?.parameters.notes ?? "",
      destination: t?.city ?? city,
    });
  }
  function save() {
    if (!form) return;
    const { start, end, notes } = form;
    const destination = form.destination ?? city;
    if (!destination) return Alert.alert("Выберите город в разделе «Поиск»");
    if (!dateOnly(start) || !dateOnly(end) || start > end)
      return Alert.alert(
        "Проверьте даты",
        "Введите даты в формате ГГГГ-ММ-ДД. Возвращение не может быть раньше выезда.",
      );
    const current = trips.find((t) => t.id === form.editId);
    const next = {
      id: current?.id ?? uid(),
      start,
      end,
      parameters: { ...current?.parameters, notes },
      city: destination,
      items: current?.items ?? [],
    };
    actions.planner.save(next);
    choose(next);
    setForm(undefined);
    openBag();
  }
  function remove(t: Trip) {
    Alert.alert("Удалить поездку и вещи?", t.city.name, [
      { text: "Отмена", style: "cancel" },
      {
        text: "Удалить",
        style: "destructive",
        onPress: () => {
          actions.planner.remove(t.id);
          setForm(undefined);
          reset();
        },
      },
    ]);
  }
  function put() {
    if (!trip || !name.trim()) return Alert.alert("Введите название вещи");
    const previous = trip.items.find((x) => x.id === editing);
    actions.checklist.put(trip.id, {
      ...(previous ?? { id: uid(), source: "manual", packed: false }),
      name: name.trim(),
    });
    reset();
    Keyboard.dismiss();
  }
  return {
    trip,
    trips,
    city,
    form,
    setForm,
    draft,
    save,
    remove,
    choose,
    openBag,
    put,
    name,
    rename,
    editing,
    reset,
    edit,
    actions,
  };
}
type Journey = ReturnType<typeof useJourney>;
export function Plans({ j, search }: { j: Journey; search: () => void }) {
  const t = useTone();
  const { form, city } = j;
  const prior = j.trips.find((x) => x.id === form?.editId);
  if (form) {
    const destination = form.destination ?? city;
    return (
      <Glass style={{ gap: 15 }}>
        <Section
          title={prior ? "Изменить поездку" : "Новая поездка"}
          icon={CalendarDays}
          action={
            <IconButton
              bare
              label="Закрыть форму"
              icon={X}
              onPress={() => j.setForm(undefined)}
            />
          }
        />
        <Tap label="Выбрать город поездки" onPress={search}>
          <View style={row}>
            <MapPin size={18} color={t.accent} />
            <Label style={fill}>{destination?.name ?? "Выберите город"}</Label>
            <ChevronRight color={t.sub} size={18} />
          </View>
        </Tap>
        {city && destination !== city && (
          <Tap
            label={"Использовать " + city.name}
            onPress={() => j.setForm({ ...form, destination: city })}
          >
            <Label style={{ color: t.accent }}>Использовать {city.name}</Label>
          </Tap>
        )}
        <View style={{ ...row, flexWrap: "wrap" }}>
          {(["start", "end"] as const).map((k) => (
            <View key={k} style={{ flexGrow: 1, flexBasis: 128 }}>
              <Field
                title={k === "start" ? "Выезд" : "Возвращение"}
                keyboardType="number-pad"
                placeholder="ГГГГ-ММ-ДД"
                value={form[k]}
                onChangeText={(s) => j.setForm({ ...form, [k]: dateField(s) })}
              />
            </View>
          ))}
        </View>
        <Field
          title="Заметки о поездке"
          placeholder="Например, поход в горы"
          value={form.notes}
          onChangeText={(notes) => j.setForm({ ...form, notes })}
        />
        <Action
          label="Сохранить и открыть багаж"
          icon={Luggage}
          onPress={j.save}
        />
        {prior && (
          <Tap label="Удалить поездку" onPress={() => j.remove(prior)}>
            <Label style={{ color: t.accent, textAlign: "center" }}>
              Удалить поездку
            </Label>
          </Tap>
        )}
      </Glass>
    );
  }
  return (
    <>
      <Action icon={Plus} label="Новая поездка" onPress={() => j.draft()} />
      {!j.trips.length && (
        <Glass style={{ gap: 14 }}>
          <Section title="Ваши путешествия" icon={BriefcaseBusiness} />
          <Label soft>
            Укажите город и даты, чтобы собрать отдельный список вещей для
            поездки.
          </Label>
        </Glass>
      )}
      {j.trips.map((trip) => {
        const p = progress(trip.items);
        return (
          <Glass key={trip.id} style={{ gap: 12 }}>
            <View style={row}>
              <View style={fill}>
                <Label style={{ fontSize: 22, fontWeight: "600" }}>
                  {cityTitle(trip.city)}
                </Label>
                <Label soft style={{ marginTop: 4 }}>
                  {dates(trip)}
                </Label>
              </View>
              <IconButton
                icon={Pencil}
                label={"Изменить поездку " + trip.city.name}
                onPress={() => j.draft(trip)}
              />
            </View>
            {!!trip.parameters.notes && (
              <Label soft>{trip.parameters.notes}</Label>
            )}
            <View
              style={{ backgroundColor: t.line, height: 4, borderRadius: 4 }}
            >
              <View
                style={{
                  width: `${p.percent}%`,
                  height: 4,
                  borderRadius: 4,
                  backgroundColor: accent,
                }}
              />
            </View>
            <Tap
              label={"Открыть багаж " + trip.city.name}
              onPress={() => {
                j.choose(trip);
                j.openBag();
              }}
            >
              <View style={row}>
                <Luggage color={t.accent} size={20} />
                <Label style={fill}>
                  Собрано {p.count} из {p.total}
                </Label>
                <ChevronRight size={17} color={t.sub} />
              </View>
            </Tap>
          </Glass>
        );
      })}
    </>
  );
}
function Box({ packed }: { packed: boolean }) {
  const [scale] = useState(() => new Animated.Value(1));
  const t = useTone();
  useEffect(() => {
    const anim = Animated.sequence([
      Animated.timing(scale, {
        toValue: 0.78,
        duration: 75,
        useNativeDriver: true,
      }),
      Animated.spring(scale, { toValue: 1, useNativeDriver: true }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [packed, scale]);
  return (
    <Animated.View
      style={{
        width: 23,
        height: 23,
        borderRadius: 8,
        justifyContent: "center",
        alignItems: "center",
        borderWidth: 1.3,
        borderColor: packed ? accent : t.muted,
        backgroundColor: packed ? accent : "transparent",
        transform: [{ scale }],
      }}
    >
      {packed && <Check color="#201007" size={16} strokeWidth={2.6} />}
    </Animated.View>
  );
}
export function Packing({ j, create }: { j: Journey; create: () => void }) {
  const t = useTone();
  const { trip, actions } = j;
  if (!trip)
    return (
      <Glass style={{ gap: 16 }}>
        <Section title="Чек-лист багажа" icon={Luggage} />
        <Label soft>
          Создайте поездку, чтобы добавить вещи и отмечать собранное.
        </Label>
        <Action label="Новая поездка" icon={Plus} onPress={create} />
      </Glass>
    );
  const p = progress(trip.items);
  function remove(x: Item) {
    actions.checklist.remove(trip!.id, x.id);
    if (x.id === j.editing) j.reset();
  }
  return (
    <>
      {j.trips.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8 }}
        >
          {j.trips.map((x) => (
            <Tap
              key={x.id}
              label={x.city.name + " " + dates(x)}
              selected={trip === x}
              onPress={() => j.choose(x)}
            >
              <View
                style={{
                  paddingHorizontal: 15,
                  paddingVertical: 11,
                  borderRadius: 22,
                  backgroundColor: trip === x ? accent : t.glass,
                }}
              >
                <Label
                  style={{
                    color: trip === x ? "#24180E" : t.ink,
                    fontSize: 14,
                  }}
                >
                  {cityTitle(x.city)} · {shortDate(x.start)}
                </Label>
              </View>
            </Tap>
          ))}
        </ScrollView>
      )}
      <Glass style={{ ...row, gap: 16 }}>
        <Ring percent={p.percent} />
        <View style={[fill, { gap: 6 }]}>
          <Label style={{ fontSize: 21, fontWeight: "600" }}>
            {cityTitle(trip.city)}
          </Label>
          <Label soft style={{ fontSize: 13 }}>
            {dates(trip)}
          </Label>
          <Label style={{ fontWeight: "500", fontSize: 14 }}>
            Собрано {p.count} из {p.total}
          </Label>
        </View>
      </Glass>
      <View style={[row, { alignItems: "flex-end" }]}>
        <View style={fill}>
          <Field
            title={j.editing ? "Изменить название" : "Добавить вещь"}
            placeholder="Название вещи"
            returnKeyType="done"
            onSubmitEditing={j.put}
            value={j.name}
            onChangeText={j.rename}
          />
        </View>
        {j.editing && <IconButton icon={X} label="Отмена" onPress={j.reset} />}
        <Action
          compact
          icon={j.editing ? Check : Plus}
          label={j.editing ? "Сохранить название" : "Добавить"}
          onPress={j.put}
        />
      </View>
      {!!trip.items.length && (
        <Glass style={{ paddingVertical: 6, paddingRight: 6 }}>
          {trip.items.map((x, i) => (
            <Fade
              key={x.id}
              style={[
                row,
                {
                  gap: 0,
                  borderTopColor: t.line,
                  borderTopWidth: i ? 1 : 0,
                  paddingVertical: 4,
                },
              ]}
            >
              <Tap
                role="checkbox"
                checked={x.packed}
                style={fill}
                label={x.name}
                onPress={() => actions.checklist.toggle(trip.id, x.id)}
              >
                <View style={row}>
                  <Box packed={x.packed} />
                  <Label
                    style={[
                      fill,
                      {
                        color: x.packed ? t.muted : t.ink,
                        textDecorationLine: x.packed ? "line-through" : "none",
                      },
                    ]}
                  >
                    {x.name}
                    {x.source === "recommended" ? " · рекомендация" : ""}
                  </Label>
                </View>
              </Tap>
              <IconButton
                bare
                icon={Pencil}
                label={"Изменить " + x.name}
                onPress={() => {
                  j.edit(x.id);
                  j.rename(x.name);
                }}
              />
              <IconButton
                bare
                icon={Trash2}
                label={"Удалить " + x.name}
                onPress={() => remove(x)}
              />
            </Fade>
          ))}
        </Glass>
      )}
    </>
  );
}
