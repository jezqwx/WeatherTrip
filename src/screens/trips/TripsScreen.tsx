import { useTranslation } from "react-i18next";
import { Pencil, Trash2, Plus, ChevronRight } from "lucide-react-native";
import { View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../../navigation/navigationTypes";
import { Page, stack, useConfirm } from "../../components/common/Page";
import { Action, Glass, IconButton, Label, Tap, fill, row, useTone } from "../../components/qa/Glass";
import { useAppSelector } from "../../store/hooks";
import { selectTrips } from "../../store/selectors";
import { workspaceActions as actions } from "../../store/workspaceAdapter";
import { progress } from "../../services/workspace";
import { isTripType } from "../../types/local";
import { tripDuration } from "../../utils/tripDates";
import { typography } from "../../theme";

export default function TripsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { t } = useTranslation();
  const tone = useTone();
  const trips = useAppSelector(selectTrips);
  const confirm = useConfirm();
  return <Page title={t("navigation.trips")}>
    {!trips.length && <Label soft>{t("ui.noTrips")}</Label>}
    {trips.map(({ id, city, start, end, parameters, items }) => {
      const { percent, count, total } = progress(items);
      return <Glass key={id} style={stack}>
        <Tap label={t("ui.packing") + " " + city.name} onPress={() => navigation.navigate("PackingList", { tripId: id })}>
          <View style={row}>
            <View style={[fill, stack]}>
              <Label style={{ fontFamily: typography.fonts.semiBold, fontSize: 22 }}>{city.name}</Label>
              <Label>{start} — {end}</Label>
              <Label soft>{t("ui.days", { days: tripDuration(start, end) })} · {isTripType(parameters.tripType)
                ? t("types." + parameters.tripType) : t("ui.missingType")}</Label>
            </View>
            <ChevronRight color={tone.ink}/>
          </View>
        </Tap>
        <View style={{ backgroundColor: tone.line, borderRadius: 4 }}>
          <View style={{ backgroundColor: tone.active, height: 4, width: `${percent}%`, borderRadius: 4 }}/>
        </View>
        <View style={row}>
          <Label style={fill}>{t("ui.packed")} · {count}/{total} · {percent}%</Label>
          <IconButton icon={Pencil} label={t("ui.editTrip")} onPress={() => navigation.navigate("EditTrip", { tripId: id })}/>
          <IconButton icon={Trash2} label={t("ui.delete")} onPress={() =>
            confirm(t("ui.deleteTrip", { name: city.name }), () => actions.planner.remove(id))}/>
        </View>
      </Glass>;
    })}
    <Action icon={Plus} label={t("ui.newTrip")} onPress={() => navigation.navigate("Main", { screen: "CreateTrip" })}/>
  </Page>;
}
