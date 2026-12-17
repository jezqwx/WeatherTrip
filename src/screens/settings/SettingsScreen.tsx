import { Languages, LocateFixed, Moon, Thermometer, History, Trash2 } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Page, Option, stack, useConfirm } from "../../components/common/Page";
import { Glass, Section, IconButton, Label } from "../../components/qa/Glass";
import { useWeatherContext } from "../../providers/WeatherProvider";
import { useAppSelector } from "../../store/hooks";
import { selectLocal } from "../../store/selectors";
import { workspaceActions as actions } from "../../store/workspaceAdapter";

const names = { kk: "Қазақша", ru: "Русский", en: "English" };
export default function SettingsScreen() {
  const { t, i18n } = useTranslation();
  const { settings, autoLocation, history, selected } = useAppSelector(selectLocal);
  const { detect, busy, notice, openSettings, manual } = useWeatherContext();
  const confirm = useConfirm();
  return <Page title={t("navigation.settings")}>
    <Glass style={stack}>
      <Section icon={Languages} title={t("language.title")}/>
      {(["kk", "ru", "en"] as const).map(language =>
        <Option key={language} title={names[language]} selected={i18n.language === language} press={() => {
          void i18n.changeLanguage(language);
          actions.settings.change({ language });
        }}/>)}
    </Glass>
    <Glass style={stack}>
      <Section icon={Thermometer} title={t("ui.units")}/>
      {(["C", "F"] as const).map(units => <Option key={units} title={"°" + units}
        selected={settings.units === units} press={() => actions.settings.change({ units })}/>)}
    </Glass>
    <Glass style={stack}>
      <Section icon={Moon} title={t("ui.theme")}/>
      {(["dark", "light"] as const).map(theme => <Option key={theme} title={t("ui." + theme)}
        selected={settings.theme === theme} press={() => actions.settings.change({ theme })}/>)}
    </Glass>
    <Glass style={stack}>
      <Section icon={LocateFixed} title={t("ui.gps")}/>
      <Option title={busy ? t("ui.loading") : t("ui.automatic")} selected={!!autoLocation}
        press={() => void detect()}/>
      {selected && <Option title={t("ui.manual") + " · " + selected.name} selected={!autoLocation}
        press={() => busy ? manual(selected) : actions.home.manual()}/>}
      {!busy && !!notice && notice !== "Местоположение определено" &&
        <Option title={t("ui.access")} selected={false} press={() => void openSettings()}/>}
    </Glass>
    <Glass style={stack}>
      <Section icon={History} title={t("ui.history")} action={history.length > 0 ?
        <IconButton icon={Trash2} label={t("ui.clearHistory")}
          onPress={() => confirm(t("ui.clearHistory"), actions.search.clear)}/> : undefined}/>
      <Label soft>{history.length ? t("ui.historyCount", { total: history.length }) : t("ui.noHistory")}</Label>
    </Glass>
  </Page>;
}
