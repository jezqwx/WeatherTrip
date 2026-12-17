import { useRef, useState } from "react";
import { Modal, View } from "react-native";
import { nanoid } from "@reduxjs/toolkit";
import { CalendarDays, Check, MapPin, Luggage, ChevronRight } from "lucide-react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp, NativeStackScreenProps } from "@react-navigation/native-stack";
import { useTranslation } from "react-i18next";
import type { RootStackParamList } from "../../navigation/navigationTypes";
import { Page, Option, stack } from "../../components/common/Page";
import { Action, Field, Glass, Label, Section, Tap, fill, row, useTone } from "../../components/qa/Glass";
import { dateField } from "../../components/qa/Travel";
import { useAppSelector } from "../../store/hooks";
import { selectSelectedCity, selectTripById } from "../../store/selectors";
import { workspaceActions as actions } from "../../store/workspaceAdapter";
import { dateOnly, isTripType, tripTypes, type City, type Trip, type TripType } from "../../types/local";
import { tripDuration } from "../../utils/tripDates";
import { radius, spacing, typography } from "../../theme";
import { CityPicker } from "../search/SearchScreen";

function TripForm({ trip, back, saved }: { trip?: Trip; back?: () => void; saved: (id: string) => void }) {
  const { t } = useTranslation();
  const tone = useTone();
  const home = useAppSelector(selectSelectedCity);
  const [place, setPlace] = useState<City | undefined>(trip?.city);
  const city = place ?? home;
  const [start, setStart] = useState(trip?.start ?? "");
  const [end, setEnd] = useState(trip?.end ?? "");
  const previous = trip?.parameters.tripType;
  const [kind, setKind] = useState<TripType | undefined>(isTripType(previous) ? previous : undefined);
  const [searching, search] = useState(false);
  const [error, setError] = useState("");
  const saving = useRef(false);
  const valid = dateOnly(start) && dateOnly(end) && end >= start;
  function save() {
    if (saving.current) return;
    if (!city) return setError("ui.pick");
    if (!valid) return setError("ui.badDates");
    if (!kind) return setError("ui.missingType");
    saving.current = true;
    const id = trip?.id ?? nanoid();
    try {
      const details = { city, start, end, parameters: { tripType: kind } };
      if (trip) actions.planner.edit(id, details);
      else actions.planner.save({ ...details, id, items: [] });
    } catch {
      saving.current = false;
      return setError("ui.failed");
    }
    saved(id);
  }
  return <Page title={t(trip ? "ui.editTrip" : "ui.newTrip")} back={back}>
    <Glass style={stack}>
      <Label soft>{t("ui.destination")}</Label>
      <Tap label={[t("ui.search"), city?.name, city?.country].filter(Boolean).join(", ")}
        onPress={() => search(true)}>
        <View style={[row, { borderRadius: radius.input, padding: spacing.md,
          backgroundColor: tone.well, borderWidth: 1, borderColor: tone.line }]}>
          <MapPin color={tone.accent} size={22}/>
          <View style={[fill, { gap: spacing.xxs }]}>
            {city && <Label style={{ fontFamily: typography.fonts.semiBold, fontSize: 17 }}>
              {[city.name, city.country ?? city.countryCode].filter(Boolean).join(", ")}
            </Label>}
            <Label style={{ color: tone.accent, fontFamily: typography.fonts.semiBold }}>
              {t(city ? "ui.changeCity" : "ui.search")}
            </Label>
          </View>
          <ChevronRight color={tone.accent} size={22}/>
        </View>
      </Tap>
      <Section icon={CalendarDays} title={t("ui.dates")}/>
      <View style={row}>
        <View style={fill}><Field title={t("ui.from")} value={start} placeholder="2026-12-18"
          keyboardType="number-pad" onChangeText={v => setStart(dateField(v))}/></View>
        <View style={fill}><Field title={t("ui.to")} value={end} placeholder="2026-12-21"
          keyboardType="number-pad" onChangeText={v => setEnd(dateField(v))}/></View>
      </View>
      {valid && <Label soft>{t("ui.days", { days: tripDuration(start, end) })}</Label>}
    </Glass>
    <Glass style={stack}>
      <Section icon={Luggage} title={t("ui.type")}/>
      {trip && !kind && <Label>{t("ui.missingType")}</Label>}
      {tripTypes.map(type => <Option key={type} title={t("types." + type)}
        selected={kind === type} press={() => setKind(type)}/>)}
    </Glass>
    {!!error && <Label>{t(error)}</Label>}
    <Action icon={Check} label={t(trip ? "ui.save" : "ui.create")} onPress={save}/>
    <Modal visible={searching} animationType="slide" onRequestClose={() => search(false)}>
      {searching && <CityPicker back={() => search(false)} select={c => {
        setPlace(actions.search.confirmCity(c, "trip"));
        search(false);
      }}/>}
    </Modal>
  </Page>;
}

export default function CreateTripScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [version, reset] = useState(0);
  return <TripForm key={version} saved={tripId => {
    reset(v => v + 1);
    navigation.navigate("Main", { screen: "Trips" });
    navigation.navigate("PackingList", { tripId });
  }}/>;
}

export function EditTripScreen({ route, navigation }: NativeStackScreenProps<RootStackParamList, "EditTrip">) {
  const trip = useAppSelector(state => selectTripById(state, route.params.tripId));
  const { t } = useTranslation();
  if (!trip) return <Page title={t("ui.missing")} back={navigation.goBack}>{null}</Page>;
  return <TripForm trip={trip} back={navigation.goBack} saved={() => navigation.goBack()}/>;
}
