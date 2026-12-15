# Запуск и сборка

Локальная среда Node 22.18.0, npm 10.9.3, Expo SDK 58. Из корня после клонирования выполнить

```sh
npm ci
npx expo-doctor
npx tsc --noEmit
npm run typecheck
npm test
npm run test:coverage
npx expo export --platform all
npx expo start
```

На iPhone открыть QR камерой в совместимом Expo Go, Mac и телефон подключить к одной сети. Для Android открыть QR в Expo Go или запустить AVD в Android Studio и нажать a в Metro. Задать координаты в Extended Controls → Location. На iOS симуляторе выбрать Features → Location. Разрешения Expo Go относятся к контейнеру. Повторить проверки на отдельной сборке.

После интеграции подтвердить уникальный android.package и владельца проекта с командой. Войти в имеющийся аккаунт самостоятельно, не передавать пароль. Проверить доступную квоту и условия, при запросе оплаты остановиться.

```sh
npx eas-cli login
npx eas-cli whoami
npx eas-cli build --platform android --profile preview
```

При первом запуске связать с согласованным проектом Expo, проверить подпись с владельцем. Дождаться Finished, сохранить URL страницы сборки и ссылку Download в отчёте, скачать APK, установить на Android и повторить QA. APK не запускается на iPhone. EAS пока не запускался. Expo export проверяет упаковку JS. npm при установке сообщил о 22 замечаниях умеренной серьёзности, перед выпуском проверить npm audit без принудительного обновления SDK.

Повторная проверка 15.12.2026. Expo config introspect подтвердил foreground-описание iOS и COARSE/FINE на Android. Валидатор @expo/eas-json прочитал профиль preview с distribution internal и buildType apk. Подпись, аккаунт и облачная сборка не проверялись. npm audit --omit=dev выявил три замечания moderate в цепочке expo → @expo/fingerprint → minimatch. Автоматическое исправление предлагает откат до Expo 52.0.49. Откат не применялся. Перед выпуском повторить проверку на командном lock-файле.
