import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Report, stale } from "../services/offline";

export function temperature(c: number, units: "C" | "F") {
  return Math.round(units === "C" ? c : c * 1.8 + 32) + " °" + units;
}
type Props = {
  units?: "C" | "F";
  online: boolean | null;
  report?: Report;
  selected: boolean;
  retry: () => void;
};
export function WeatherStatus({
  online,
  report,
  selected,
  retry,
  units = "C",
}: Props) {
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => tick(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);
  const v = report?.value;
  const loading = selected && !report;
  const warm = !v || v.data.current.code <= 3;
  return (
    <View
      style={{
        backgroundColor: "#161316",
        borderRadius: 26,
        overflow: "hidden",
        padding: 22,
        gap: 12,
        borderWidth: 1,
        borderColor: "#ffffff30",
        experimental_backgroundImage: warm
          ? "linear-gradient(145deg, #FF6D29, #453027, #161316)"
          : "linear-gradient(145deg, #294967, #161316)",
      }}
    >
      <Text
        style={{
          alignSelf: "flex-start",
          backgroundColor: "#16131688",
          color: "white",
          borderRadius: 16,
          paddingHorizontal: 14,
          paddingVertical: 7,
        }}
      >
        {online === null ? "Проверяем сеть" : online ? "В сети" : "Офлайн"}
      </Text>
      {loading && (
        <ActivityIndicator
          color="#FF6D29"
          accessibilityLabel="Загрузка прогноза"
        />
      )}
      <Text style={{ color: "#FFFFFF", fontSize: 21, fontWeight: "500" }}>
        {v
          ? v.city.name
          : loading
            ? "Загружаем прогноз…"
            : selected
              ? "Нет сохранённого прогноза"
              : "Выберите город"}
      </Text>
      {v && (
        <>
          <Text style={{ color: "white", fontSize: 48, fontWeight: "500" }}>
            {temperature(v.data.current.temp, units)}
          </Text>
          <Text style={{ color: "#BABABA" }}>
            {report?.source === "cache" ? "Из памяти" : "Open-Meteo"} ·{" "}
            {new Date(v.updated).toLocaleString()}{" "}
            {stale(v.updated, Math.max(now, Date.now())) ? "· Устарел" : ""}
          </Text>
        </>
      )}
      {report?.warning && (
        <Text accessibilityLiveRegion="polite" style={{ color: "white" }}>
          {report.warning}
        </Text>
      )}
      {online && report && report.source !== "api" && !report.refreshing && (
        <Pressable
          accessibilityRole="button"
          onPress={retry}
          style={{
            backgroundColor: "#FF6D29",
            padding: 14,
            borderRadius: 28,
          }}
        >
          <Text
            style={{
              color: "#161316",
              textAlign: "center",
              fontWeight: "600",
            }}
          >
            Повторить запрос
          </Text>
        </Pressable>
      )}
    </View>
  );
}
