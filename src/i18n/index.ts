import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';
import { getLocales } from 'expo-localization';

import ru from './locales/ru.json';
import kk from './locales/kk.json';
import en from './locales/en.json';

const deviceLanguage = getLocales()[0]?.languageCode;

const supportedLanguages = ['ru', 'kk', 'en'];

const initialLanguage =
  deviceLanguage && supportedLanguages.includes(deviceLanguage)
    ? deviceLanguage
    : 'ru';

const i18n = createInstance();
i18n.use(initReactI18next).init({
  resources: {
    ru: { translation: ru },
    kk: { translation: kk },
    en: { translation: en },
  },

  lng: initialLanguage,
  fallbackLng: 'ru',

  interpolation: {
    escapeValue: false,
  },
});

export default i18n;