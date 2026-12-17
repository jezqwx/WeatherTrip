import React, { useEffect, useState } from 'react';

import {
  View,
  StyleSheet,
} from 'react-native';

import { StatusBar } from 'expo-status-bar';
import { Provider } from 'react-redux';
import { store } from './src/store/store';
import { PersistenceGate } from './src/providers/PersistenceGate';
import { WeatherProvider } from './src/providers/WeatherProvider';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import {
  useFonts,
  Manrope_300Light,
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
} from '@expo-google-fonts/manrope';

import i18n from './src/i18n';
import { workspaceActions } from './src/store/workspaceAdapter';

import SplashScreen from './src/screens/onboarding/SplashScreen';
import LanguageScreen from './src/screens/onboarding/LanguageScreen';
import OnboardingScreen from './src/screens/onboarding/OnboardingScreen';

import AppNavigator from './src/navigation/AppNavigator';

import { colors, typography } from './src/theme';
import { AppFonts } from './src/components/qa/Glass';

type Screen =
  | 'splash'
  | 'language'
  | 'onboarding'
  | 'home';

function LanguageStep({ next }: { next: () => void }) {
  useEffect(() => {
    const saved = store.getState().trip.settings.language;
    if (saved) void i18n.changeLanguage(saved);
  }, []);
  return <LanguageScreen onContinue={() => {
    const language = i18n.language;
    if (language === 'ru' || language === 'kk' || language === 'en') {
      workspaceActions.settings.change({ language });
    }
    next();
  }} />;
}

export default function App() {
  const [screen, setScreen] = useState<Screen>('splash');

  const [fontsLoaded, fontError] = useFonts({
    Manrope_300Light,
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
  });

  useEffect(() => {
    if (!fontsLoaded) return;

    const timer = setTimeout(() => {
      setScreen('language');
    }, 2500);

    return () => clearTimeout(timer);
  }, [fontsLoaded]);

  if (fontError) {
    throw fontError;
  }

  if (!fontsLoaded) {
    return <View style={styles.container} />;
  }

  return (
    <GestureHandlerRootView style={styles.container}>
      <SafeAreaProvider>
        <StatusBar style="light" />

        {screen === 'splash' && (
          <SplashScreen />
        )}

        {screen !== 'splash' && (
          <Provider store={store}>
            <AppFonts.Provider value={typography.fonts}>
              <PersistenceGate>
                {screen === 'language' && <LanguageStep next={() => setScreen('onboarding')} />}
                {screen === 'onboarding' && <OnboardingScreen onFinish={() => setScreen('home')} />}
                {screen === 'home' && (
                  <WeatherProvider>
                    <AppNavigator />
                  </WeatherProvider>
                )}
              </PersistenceGate>
            </AppFonts.Provider>
          </Provider>
        )}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
});
