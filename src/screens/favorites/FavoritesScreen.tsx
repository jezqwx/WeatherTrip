import { useTranslation } from "react-i18next";
import { Search } from "lucide-react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { BottomTabScreenProps } from "@react-navigation/bottom-tabs";
import type { BottomTabParamList, RootStackParamList } from "../../navigation/navigationTypes";
import { Page } from "../../components/common/Page";
import { Action, Label } from "../../components/qa/Glass";
import { Favorite } from "../../components/qa/Places";
import { useWeatherContext } from "../../providers/WeatherProvider";
import { cityId } from "../../services/storage";
import { useAppSelector } from "../../store/hooks";
import { selectLocal } from "../../store/selectors";
import { workspaceActions as actions } from "../../store/workspaceAdapter";
import { cityDetail, conditionText, summary } from "../../utils/weatherView";

export default function FavoritesScreen({ navigation }: BottomTabScreenProps<BottomTabParamList, "Favorites">) {
  const { t } = useTranslation();
  const root = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { favorites, settings } = useAppSelector(selectLocal);
  const { manual, report } = useWeatherContext();
  return <Page title={t("navigation.favorites")}>
    {!favorites.length && <Label soft>{t("ui.noFavorites")}</Label>}
    {favorites.map(city => <Favorite key={cityId(city)} city={city} units={settings.units}
      live={report?.source === "api" ? report.value : null}
      copy={{ title: /^-?\d+\.\d+,\s*-?\d+\.\d+$/.test(city.name) ? t("ui.gps") : city.name, detail: cityDetail(city), remove: t("ui.unlike") + " " + city.name,
        condition: code => conditionText(t, code), summary: (v, now, live) => summary(t, v, now, live) }}
      toggle={() => actions.favorites.toggle(city)}
      select={() => { manual(city); navigation.navigate("Weather"); }}/>)}
    <Action label={t("ui.search")} icon={Search} onPress={() => root.navigate("Search")}/>
  </Page>;
}
