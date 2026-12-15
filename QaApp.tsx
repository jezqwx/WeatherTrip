import { recover } from "./src/services/storage";
import { Alert, ActivityIndicator, Pressable, Text, View } from "react-native";
import { useLocal } from "./src/hooks/useLocal";
import { Checks } from "./src/screens/Checks";
import { demoWeather, searchCities } from "./src/services/demoWeather";
export default function App() {
  const session = useLocal();
  if (!session.data)
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: "#161316",
          justifyContent: "center",
          alignItems: "center",
          gap: 20,
        }}
      >
        {session.error ? (
          <>
            <Pressable onPress={session.reload}>
              <Text style={{ color: "white" }}>
                Ошибка чтения · Повторить без удаления данных
              </Text>
            </Pressable>
            <Pressable
              onPress={() =>
                Alert.alert(
                  "Восстановить предыдущую версию?",
                  "Последняя правка может быть потеряна.",
                  [
                    { text: "Отмена" },
                    {
                      text: "Восстановить",
                      onPress: () =>
                        void recover().then(session.reload, () =>
                          Alert.alert("Копия недоступна"),
                        ),
                    },
                  ],
                )
              }
            >
              <Text style={{ color: "#FF6D29" }}>Восстановить из копии</Text>
            </Pressable>
          </>
        ) : (
          <>
            <ActivityIndicator color="#FF6D29" />
            <Text style={{ color: "white" }}>Восстанавливаем данные…</Text>
          </>
        )}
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
