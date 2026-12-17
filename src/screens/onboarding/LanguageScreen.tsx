import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Animated,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { CloudSun, Check, ArrowRight } from 'lucide-react-native';
import Svg, {
  Defs,
  RadialGradient,
  Stop,
  Rect,
} from 'react-native-svg';

import { colors, typography } from '../../theme';

type Props = {
  onContinue: () => void;
};

const languages = [
  { code: 'kk', name: 'Қазақша', label: 'KZ' },
  { code: 'ru', name: 'Русский', label: 'RU' },
  { code: 'en', name: 'English', label: 'EN' },
];

export default function LanguageScreen({ onContinue }: Props) {
  const { t, i18n } = useTranslation();

  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(24)).current;

  useEffect(() => {
    const animation = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 650,
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 650,
        useNativeDriver: true,
      }),
    ]);

    animation.start();

    return () => animation.stop();
  }, [opacity, translateY]);

  return (
    <View style={styles.container}>
      <View
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
      >
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient
              id="languageGlow"
              cx="75%"
              cy="0%"
              rx="95%"
              ry="48%"
            >
              <Stop
                offset="0%"
                stopColor="#FF7B32"
                stopOpacity={0.85}
              />
              <Stop
                offset="35%"
                stopColor="#D8541C"
                stopOpacity={0.55}
              />
              <Stop
                offset="70%"
                stopColor="#642813"
                stopOpacity={0.35}
              />
              <Stop
                offset="100%"
                stopColor="#0E0E0E"
                stopOpacity={0}
              />
            </RadialGradient>
          </Defs>

          <Rect
            width="100%"
            height="100%"
            fill="url(#languageGlow)"
          />
        </Svg>
      </View>

      <SafeAreaView style={styles.safeArea}>
        <Animated.View
          style={[
            styles.content,
            {
              opacity,
              transform: [{ translateY }],
            },
          ]}
        >
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            <View style={styles.brand}>
              <CloudSun
                size={30}
                color={colors.white}
                strokeWidth={1.6}
              />

              <Text style={styles.brandText}>
                WeatherTrip
              </Text>
            </View>

            <View style={styles.heading}>
              <Text style={styles.title}>
                {t('language.title')}
              </Text>

              <Text style={styles.subtitle}>
                {t('language.subtitle')}
              </Text>
            </View>

            <View style={styles.languageList}>
              {languages.map((language) => {
                const selected =
                  i18n.language === language.code;

                return (
                  <Pressable
                    key={language.code}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    onPress={() => {
                      void i18n.changeLanguage(language.code);
                    }}
                    style={({ pressed }) => [
                      styles.languageItem,
                      selected && styles.selectedItem,
                      pressed && styles.pressed,
                    ]}
                  >
                    <View
                      style={[
                        styles.languageBadge,
                        selected && styles.selectedBadge,
                      ]}
                    >
                      <Text
                        style={[
                          styles.languageCode,
                          selected && styles.selectedCode,
                        ]}
                      >
                        {language.label}
                      </Text>
                    </View>

                    <Text style={styles.languageName}>
                      {language.name}
                    </Text>

                    <View
                      style={[
                        styles.radio,
                        selected && styles.radioSelected,
                      ]}
                    >
                      {selected && (
                        <Check
                          size={15}
                          color={colors.white}
                          strokeWidth={2.5}
                        />
                      )}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          <Pressable
            accessibilityRole="button"
            onPress={onContinue}
            style={({ pressed }) => [
              styles.button,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.buttonText}>
              {t('language.continue')}
            </Text>

            <ArrowRight
              size={22}
              color={colors.black}
              strokeWidth={1.8}
            />
          </Pressable>
        </Animated.View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },

  safeArea: {
    flex: 1,
  },

  content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingBottom: 16,
  },

  scrollContent: {
    flexGrow: 1,
    paddingBottom: 32,
  },

  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginTop: 22,
  },

  brandText: {
    color: colors.white,
    fontFamily: typography.fonts.semiBold,
    fontSize: 22,
    letterSpacing: -1,
  },

  heading: {
    marginTop: 100,
    marginBottom: 38,
    gap: 12,
  },

  title: {
    fontFamily: typography.fonts.semiBold,
    fontSize: 34,
    letterSpacing: -1.5,
    color: colors.white,
  },

  subtitle: {
    fontFamily: typography.fonts.regular,
    fontSize: 15,
    lineHeight: 23,
    color: colors.textSecondary,
  },

  languageList: {
    gap: 12,
  },

  languageItem: {
    minHeight: 78,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.045)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    gap: 16,
  },

  selectedItem: {
    backgroundColor: 'rgba(255,109,41,0.09)',
    borderColor: colors.primary,
  },

  languageBadge: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.07)',
  },

  selectedBadge: {
    backgroundColor: 'rgba(255,109,41,0.16)',
  },

  languageCode: {
    fontFamily: typography.fonts.semiBold,
    fontSize: 13,
    color: colors.textSecondary,
  },

  selectedCode: {
    color: colors.primaryLight,
  },

  languageName: {
    flex: 1,
    fontFamily: typography.fonts.medium,
    fontSize: 17,
    color: colors.white,
  },

  radio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#555555',
    justifyContent: 'center',
    alignItems: 'center',
  },

  radioSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },

  button: {
    minHeight: 60,
    borderRadius: 32,
    backgroundColor: colors.white,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    marginTop: 12,
    paddingHorizontal: 20,
    paddingVertical: 16,
  },

  buttonText: {
    fontFamily: typography.fonts.semiBold,
    fontSize: 17,
    color: colors.black,
    letterSpacing: -0.4,
  },

  pressed: {
    opacity: 0.75,
    transform: [{ scale: 0.98 }],
  },
});