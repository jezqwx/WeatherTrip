import { recover } from "./src/services/storage";
import { Alert, ActivityIndicator, View } from "react-native";
import { RotateCcw, CloudSun } from "lucide-react-native";
import {
  Action,
  Atmosphere,
  Glass,
  Tap,
  Label,
} from "./src/components/qa/Glass";

import { useLocal } from "./src/hooks/useLocal";
import { Checks } from "./src/screens/Checks";
import { demoWeather, searchCities } from "./src/services/demoWeather";
import {
  SafeAreaProvider,
  initialWindowMetrics,
} from "react-native-safe-area-context";
export default function App() {
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <Session />
    </SafeAreaProvider>
  );
}
function Session() {
  const session = useLocal();
  function restore() {
    Alert.alert(
      "Восстановить предыдущую версию?",
      "Последняя правка может быть потеряна.",
      [
        { text: "Отмена", style: "cancel" },
        {
          text: "Восстановить",
          onPress: () =>
            void recover().then(session.reload, () =>
              Alert.alert("Копия недоступна"),
            ),
        },
      ],
    );
  }
  if (!session.data)
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: "#161316",
          justifyContent: "center",
          padding: 24,
        }}
      >
        <Atmosphere />
        <Glass
          style={{
            gap: 16,
            width: "100%",
            alignSelf: "center",
            maxWidth: 400,
            alignItems: "center",
            padding: 24,
          }}
        >
          <CloudSun color="#FFAC70" size={36} strokeWidth={1.5} />
          {session.error ? (
            <>
              <Label style={{ fontSize: 20, fontWeight: "600" }}>
                Ошибка чтения
              </Label>
              <Action
                icon={RotateCcw}
                label="Повторить без удаления"
                onPress={session.reload}
              />
              <Tap label="Восстановить из копии" onPress={restore}>
                <Label>Восстановить из копии</Label>
              </Tap>
            </>
          ) : (
            <>
              <Label>Восстанавливаем данные…</Label>
              <ActivityIndicator color="#FF6D29" />
            </>
          )}
        </Glass>
      </View>
    );
  return (
    <Checks
      {...session}
      data={session.data}
      loader={demoWeather}
      search={searchCities}
    />
  );
}
