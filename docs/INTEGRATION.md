# Подключение к общему проекту

1. Общая ветка `feature/team-integration` включает исходную историю `feature/location-storage-qa` через `feature/state-api-logic`. Для сохранения происхождения перенесённых изменений в сообщениях указан Source-commit исходной локальной истории. Начальная инициализация проекта не переносилась. Зависимости объединены с командными через Expo CLI.
2. Установить зависимости через npm ci. Команда npm start оставляет App.tsx команды. Для отдельной проверки запустить npm run start:qa. При сборке профиля preview флаг EXPO_PUBLIC_WEATHERTRIP_QA=1 подключает QaApp.tsx и отдельный проект EAS. Проверки описаны в BUILD.md.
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

6. Один раз в общем родительском компоненте после восстановления подключить useWeather(selected, !!autoLocation, actions.home.select, loader). loader — стабильная функция Loader из offline.ts. Передавать результат хука в дочерние экраны. Заменить demoWeather и searchCities из demoWeather.ts реализациями команды. Сохранить useLocal, Checks и QaApp.tsx только для проверочного режима. Для session.test.tsx оставить QA-оболочку в тестовом окружении или адаптировать её импорт. Версия test-renderer согласуется с jest-expo.

|Экран|Чтение и действия|
|---|---|
|Погода|WeatherStatus получает online, report, retry, selected как boolean и units. detect() определяет GPS, openSettings() открывает настройки.|
|Поиск|Search возвращает City[]. Передавать выбор в weather.manual(city), чтобы отменить влияние запоздалого GPS. actions.search.clear очищает историю.|
|Планирование|actions.planner.save(trip) создаёт или заменяет поездку по id. Передавать имеющиеся items и parameters при правке. remove(id) удаляет поездку.|
|Багаж|actions.checklist.put(tripId,item), toggle(tripId,itemId), remove(tripId,itemId). Для генератора tripSlice передавать source recommended и стабильные id, сохранять packed.|
|Избранное|actions.favorites.toggle(city), выбор через weather.manual(city).|
|Настройки|actions.settings.change({theme,units}), weather.clear() удаляет прогнозы.|

Поля дат строго ГГГГ-ММ-ДД. Идентификаторы поездок и вещей уникальны в соответствующем списке. Обработать ошибку валидации перед выходом из формы. Общая навигация и правила температурных рекомендаций остаются за участниками 1 и 2.
