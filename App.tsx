import React, { useEffect, useState } from 'react';

import {
  View,
  StyleSheet,
} from 'react-native';

import { StatusBar } from 'expo-status-bar';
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

import './src/i18n';

import SplashScreen from './src/screens/onboarding/SplashScreen';
import LanguageScreen from './src/screens/onboarding/LanguageScreen';
import OnboardingScreen from './src/screens/onboarding/OnboardingScreen';

import AppNavigator from './src/navigation/AppNavigator';

import { colors } from './src/theme';

type Screen =
  | 'splash'
  | 'language'
  | 'onboarding'
  | 'home';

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

        {screen === 'language' && (
          <LanguageScreen
            onContinue={() => setScreen('onboarding')}
          />
        )}

        {screen === 'onboarding' && (
          <OnboardingScreen
            onFinish={() => setScreen('home')}
          />
        )}

        {screen === 'home' && (
          <AppNavigator />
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