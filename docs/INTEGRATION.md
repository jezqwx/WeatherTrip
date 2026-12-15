# Подключение к общему проекту

1. Когда появится URL, клонировать командный репозиторий в соседнюю папку, создать feature/location-storage-qa от origin/main. Перенести src/services, src/types/local.ts, src/components/WeatherStatus.tsx, src/tests и docs с проверкой конфликтов. Сверить SDK, вручную объединить scripts, jest, плагины app.json и профиль eas.json. Не заменять App.tsx, package-lock.json и store команды. Этот локальный репозиторий имеет независимый корневой коммит.
2. В общей папке выполнить `npx expo install expo-location @react-native-async-storage/async-storage @react-native-community/netinfo` и `npx expo install jest-expo jest @types/jest --dev`. Запустить проверки BUILD.md.
3. Участник 2 согласует Local, City, Forecast в src/types/local.ts. Прогноз хранится в °C, daily.temp обозначает максимум. В selectLocal явно собрать favorites, history, selected, trips, settings без loading и ошибок. Использовать неизменяемые обновления. В root reducer обработать одно действие restoreLocal, заменяющее эти поля.
4. До монтирования навигации один раз вызвать следующий код с функциями команды. Пока промис выполняется, показывать «Восстанавливаем данные…».

```ts
const bridge = await hydrate(store, selectLocal,
  data => { store.dispatch(restoreLocal(data)) }, showStorageError)
if (bridge) mountNavigation()
else showRecoveryScreen()
```

При ошибке чтения предложить повтор. Удаление user.remove() только после явного согласия. Для повтора записи вызвать bridge.retry(), для ожидания очереди await bridge.flush(), при демонтаже bridge.stop(). Убрать прямые записи user из демо при переходе на Redux.

5. Участник 1 подключает WeatherStatus к экрану прогноза. Пример эффектов в App.tsx. На старте без сохранённого выбора и по кнопке вызвать locate(). При ok отправить place в действие выбора города. При blocked открыть settings() по кнопке и один раз вызвать locate(false) на AppState active. Оставить ручной выбор при любой ошибке.
6. Передать в load(city, online, loader) функцию участника 2, возвращающую Promise<Forecast> по latitude и longitude. Заменить demoWeather. При смене города или online повторить load, игнорировать старые ответы после размонтирования. Отписаться от watchNetwork. Для экранов поездки менять Local.trips через Redux, сохранять source и packed каждой вещи. Рекомендации генерирует участник 2.
7. Вместе проверить сценарии QA_REPORT. Временный экран использует системный шрифт и одну поездку. Финальные темы, навигация и погодные фоны остаются за участником 1.
