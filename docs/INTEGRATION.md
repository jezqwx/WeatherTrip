# Подключение к общему проекту

1. Когда появится URL, клонировать командный репозиторий в соседнюю папку, создать feature/location-storage-qa от origin/main. Перенести src/services, src/hooks/useWeather.ts, src/types/local.ts, src/components/WeatherStatus.tsx, src/tests и docs с проверкой конфликтов. Сверить SDK, вручную объединить scripts, jest, плагины app.json и профиль eas.json. Не заменять App.tsx, package-lock.json и store команды. Этот локальный репозиторий имеет независимый корневой коммит.
2. В общей папке выполнить `npx expo install expo-location @react-native-async-storage/async-storage @react-native-community/netinfo` и `npx expo install jest-expo jest @types/jest --dev`. Запустить проверки BUILD.md.
3. Участник 2 согласует Local, City, Forecast в src/types/local.ts. Прогноз хранится в °C, daily.temp обозначает максимум. В selectLocal явно собрать favorites, history, selected, autoLocation, trips, settings без loading и ошибок. Использовать неизменяемые обновления. В root reducer обработать одно действие restoreLocal, заменяющее эти поля.
4. До монтирования навигации один раз вызвать следующий код с функциями команды. Пока промис выполняется, показывать «Восстанавливаем данные…».

```ts
const bridge = await hydrate(store, selectLocal,
  data => { store.dispatch(restoreLocal(data)) }, showStorageError)
if (bridge) mountNavigation()
else showRecoveryScreen()
```

При ошибке чтения предложить повтор. Удаление user.remove() только после явного согласия. Для повтора записи вызвать bridge.retry(), для ожидания очереди await bridge.flush(), при демонтаже bridge.stop().

При повреждении предложить recover() после подтверждения и повторить загрузку. Успешный flush означает завершение очереди, итог записи определяют onError и пятый аргумент hydrate (saving/saved).

5. Создать один экземпляр адаптера. applyLocal заменяет только сохраняемые поля, остальные поля Redux должны остаться нетронутыми. Не использовать второй store. Экраны читают данные через useSelector. Для selectLocal использовать мемоизированный селектор и сохранить ссылку selected при несвязанных изменениях.

```ts
const actions = screens(() => selectLocal(store.getState()),
  next => { store.dispatch(applyLocal(next)) })
```

6. Один раз в общем родительском компоненте после восстановления подключить useWeather(selected, !!autoLocation, actions.home.select, loader). loader — стабильная функция Loader из offline.ts. Передавать результат хука в дочерние экраны. Заменить demoWeather и searchCities из demoWeather.ts реализациями команды. Не копировать useLocal, Checks и App.tsx поверх командных файлов. Для session.test.tsx оставить QA-оболочку в тестовом окружении или адаптировать её импорт. Версия test-renderer согласуется с jest-expo.

|Экран|Чтение и действия|
|---|---|
|Погода|WeatherStatus получает online, report, retry, selected как boolean и units. detect() определяет GPS, openSettings() открывает настройки.|
|Поиск|Search возвращает City[]. Передавать выбор в weather.manual(city), чтобы отменить влияние запоздалого GPS. actions.search.clear очищает историю.|
|Планирование|actions.planner.save(trip) создаёт или заменяет поездку по id. Передавать имеющиеся items и parameters при правке. remove(id) удаляет поездку.|
|Багаж|actions.checklist.put(tripId,item), toggle(tripId,itemId), remove(tripId,itemId). Для генератора tripSlice передавать source recommended и стабильные id, сохранять packed.|
|Избранное|actions.favorites.toggle(city), выбор через weather.manual(city).|
|Настройки|actions.settings.change({theme,units}), weather.clear() удаляет прогнозы.|

Поля дат строго ГГГГ-ММ-ДД. Идентификаторы поездок и вещей уникальны в соответствующем списке. Обработать ошибку валидации перед выходом из формы. Общая навигация и правила температурных рекомендаций остаются за участниками 1 и 2.
