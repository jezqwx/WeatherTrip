import { useEffect, useRef, useState } from "react";
import { View, FlatList, RefreshControl, ActivityIndicator } from "react-native";
import { Heart, History, MapPin, RefreshCw, Search, Trash2, X } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../../navigation/navigationTypes";
import { Page, stack, useConfirm } from "../../components/common/Page";
import { Action, Field, Glass, IconButton, Label, Section, Tap, fill, row, useTone } from "../../components/qa/Glass";
import { canSearch } from "../../services/weather/geocodingApi";
import { useWeatherContext } from "../../providers/WeatherProvider";
import { cityId } from "../../services/storage";
import { useAppDispatch, useAppSelector } from "../../store/hooks";
import { selectFavorites, selectHistory } from "../../store/selectors";
import { clearSearch, searchChanged } from "../../store/slices/searchSlice";
import { workspaceActions as actions } from "../../store/workspaceAdapter";
import type { City } from "../../types/local";
import { cityDetail } from "../../utils/weatherView";

export function CityPicker({ back, select }: { back: () => void; select: (city: City) => void }) {
  const { t, i18n } = useTranslation();
  const confirm = useConfirm();
  const { online } = useWeatherContext();
  const dispatch = useAppDispatch();
  const tone = useTone();
  const [pull, setPull] = useState<{ id: string; previous: City[] }>();
  const { query, results, requestId, status, language: requested } = useAppSelector(state => state.search);
  const history = useAppSelector(selectHistory);
  const favorites = useAppSelector(selectFavorites);
  const language = i18n.language === "kk" || i18n.language === "en" ? i18n.language : "ru";
  const search = (input: string) => dispatch(searchChanged({ query: input, language, online }));
  useEffect(() => () => { dispatch(clearSearch()); }, [dispatch]);

  const lastOnline = useRef(online);
  useEffect(() => {
    const networkChanged = lastOnline.current !== online && lastOnline.current !== null;
    lastOnline.current = online;
    if (canSearch(query) && (language !== requested || networkChanged)) {
      dispatch(searchChanged({ query, language, online }));
    }
  }, [dispatch, query, language, requested, online]);

  const loading = status === "loading";
  const refreshing = loading && requestId === pull?.id;
  const enabled = canSearch(query) && online === true && !loading;
  function section(group: "results" | "favorites" | "history", cities: City[]) {
    const unique = new Map(cities.map(city => [city.geocodingId ?? cityId(city), city]));
    return Array.from(unique, ([id, city]) => ({ key: group + ":" + id, group, city }));
  }
  const rows = [...section("results", online === false ? [] : refreshing && pull ? pull.previous : results),
    ...section("favorites", favorites), ...section("history", history)];
  function place(city: City) {
      const liked = favorites.some(f => cityId(f) === cityId(city));
      return <View style={row}>
        <Tap style={fill} label={city.name + ", " + cityDetail(city)} onPress={() => select(city)}>
          <Label>{city.name}</Label>
          <Label soft style={{ fontSize: 12 }}>{cityDetail(city)}</Label>
        </Tap>
        <IconButton bare icon={Heart} label={t(liked ? "ui.unlike" : "ui.like") + " " + city.name}
          on={liked} onPress={() => actions.favorites.toggle(city)}/>
      </View>;
  }
  return <Page title={t("ui.search")} back={back} list={(header, bottom) =>
    <FlatList data={rows} keyExtractor={entry => entry.key} ListHeaderComponent={<>{header}</>}
      contentContainerStyle={{ paddingBottom: bottom, gap: 12 }}
      keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} tintColor={tone.accent}
        colors={[tone.accent]} enabled={enabled || refreshing}
        onRefresh={enabled ? () => setPull({ id: search(query).payload.id, previous: results }) : undefined}/>}
      ListEmptyComponent={loading || status === "error" ? undefined :
        <Glass><Label soft>{t(status === "empty" ? "ui.noResults" : "ui.noHistory")}</Label></Glass>}
      renderItem={({ item, index }) => <Glass style={stack}>
        {rows[index - 1]?.group !== item.group && <>
          {item.group === "favorites" && <Section title={t("navigation.favorites")} icon={MapPin}/>}
          {item.group === "results" && <Section title={t("ui.results")} icon={Search}/>}
          {item.group === "history" && <Section title={t("ui.history")} icon={History} action={
            <IconButton icon={Trash2} label={t("ui.clearHistory")}
              onPress={() => confirm(t("ui.clearHistory"), actions.search.clear)}/>}/>}
        </>}
        {place(item.city)}
      </Glass>}/>}
  >
    <Glass style={stack}>
      <View style={row}>
        <View style={fill}>
          <Field title={t("ui.city")} placeholder={t("ui.minimum")} reserveEnd autoFocus autoCorrect={false}
            value={query} onChangeText={search} returnKeyType="search"/>
          {loading && !refreshing && <View pointerEvents="none" style={{ position: "absolute", right: 12, bottom: 14 }}>
            <ActivityIndicator size="small" color={tone.accent} accessibilityLabel={t("ui.loading")}/>
          </View>}
        </View>
        <View style={{ width: 44, height: 44, marginTop: 22, alignItems: "center", justifyContent: "center" }}>
          {query ? <IconButton label={t("ui.clear")} icon={X} onPress={() => dispatch(clearSearch())}/>
            : <Search color={tone.muted} size={20}/>}
        </View>
      </View>
      {language === "kk" && <Label soft>{t("ui.languages")}</Label>}
      {online === false ? <Label>{t("ui.offline")}</Label> : <>
        {status === "empty" && rows.length > 0 && <Label soft>{t("ui.noResults")}</Label>}
        {status === "error" && <>
          <Label>{t("ui.searchError")}</Label>
          <Action label={t("ui.retry")} icon={RefreshCw} onPress={() => search(query)}/>
        </>}
      </>}
    </Glass>
  </Page>;
}

export default function SearchScreen({ navigation }: NativeStackScreenProps<RootStackParamList, "Search">) {
  const { manual } = useWeatherContext();
  return <CityPicker back={navigation.goBack} select={city => {
    actions.search.confirmCity(city, { manual });
    navigation.popTo("Main", { screen: "Weather" });
  }}/>;
}
