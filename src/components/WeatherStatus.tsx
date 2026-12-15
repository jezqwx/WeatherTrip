import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { Report, stale } from "../services/offline";
export function WeatherStatus({
  online,
  report,
}: {
  online: boolean | null;
  report?: Report;
}) {
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => tick(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);
  const v = report?.value;
  return (
    <View
      style={{
        backgroundColor: "#453027",
        padding: 18,
        borderRadius: 22,
        gap: 8,
      }}
    >
      <Text style={{ color: "#FF6D29" }}>
        {online === null ? "Проверяем сеть" : online ? "В сети" : "Офлайн"}
      </Text>
      <Text style={{ color: "white", fontSize: 22 }}>
        {v
          ? v.city.name + "  " + v.data.current.temp + " °C"
          : report
            ? "Нет сохранённого прогноза"
            : "Выберите город или дождитесь загрузки"}
      </Text>
      {v && (
        <Text style={{ color: "#BABABA" }}>
          {report?.source === "cache" ? "Из памяти" : "Open-Meteo"} ·{" "}
          {new Date(v.updated).toLocaleString()}{" "}
          {stale(v.updated, Math.max(now, Date.now())) ? "· Устарел" : ""}
        </Text>
      )}
      <Text style={{ color: "white" }}>{report?.warning}</Text>
    </View>
  );
}
