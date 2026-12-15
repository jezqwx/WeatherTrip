import React, { useEffect, useState } from 'react';

import {
  View,
  Text,
  StyleSheet,
  Pressable,
} from 'react-native';

import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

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

import { colors, typography } from './src/theme';

type Screen =
  | 'splash'
  | 'language'
  | 'onboarding'
  | 'home';

export default function App() {
  const { t } = useTranslation();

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
    return <View style={styles.loading} />;
  }

  return (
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
        <View style={styles.home}>
          <Text style={styles.homeTitle}>
            {t('navigation.weather')}
          </Text>

          <Pressable
            onPress={() => setScreen('language')}
          >
            <Text style={styles.backText}>
              {t('common.back')}
            </Text>
          </Pressable>
        </View>
      )}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    backgroundColor: colors.background,
  },

  home: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 24,
  },

  homeTitle: {
    fontFamily: typography.fonts.semiBold,
    fontSize: 32,
    color: colors.white,
  },

  backText: {
    fontFamily: typography.fonts.medium,
    fontSize: 16,
    color: colors.primary,
  },
});