import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  ImageBackground,
  Pressable,
  ScrollView,
  useWindowDimensions,
} from 'react-native';

import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { ArrowRight, CloudSun } from 'lucide-react-native';

import { colors, typography } from '../../theme';

type Props = {
  onFinish: () => void;
};

const slides = [
  {
    id: 'weather',
    image: require('../../../assets/images/onboarding-weather.jpg'),
  },
  {
    id: 'travel',
    image: require('../../../assets/images/onboarding-travel.jpg'),
  },
  {
    id: 'packing',
    image: require('../../../assets/images/onboarding-packing.jpg'),
  },
];

export default function OnboardingScreen({ onFinish }: Props) {
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const [currentIndex, setCurrentIndex] = useState(0);

  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const scrollX = useRef(new Animated.Value(0)).current;

  const isLastSlide = currentIndex === slides.length - 1;

  const handleNext = () => {
    if (isLastSlide) {
      onFinish();
      return;
    }

    scrollRef.current?.scrollTo({
      x: (currentIndex + 1) * width,
      animated: true,
    });
  };

  return (
    <View style={styles.container}>
      <Animated.ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event(
          [
            {
              nativeEvent: {
                contentOffset: { x: scrollX },
              },
            },
          ],
          { useNativeDriver: true }
        )}
        onMomentumScrollEnd={(event) => {
          const index = Math.round(
            event.nativeEvent.contentOffset.x / width
          );

          setCurrentIndex(index);
        }}
      >
        {slides.map((slide) => (
          <View
            key={slide.id}
            style={{ width, height }}
          >
            <ImageBackground
              source={slide.image}
              style={styles.background}
              resizeMode="cover"
            >
              <LinearGradient
                colors={[
                  'rgba(0,0,0,0.35)',
                  'rgba(0,0,0,0.02)',
                  'rgba(0,0,0,0.12)',
                  'rgba(8,8,8,0.80)',
                  '#0E0E0E',
                ]}
                locations={[0, 0.24, 0.43, 0.74, 1]}
                style={StyleSheet.absoluteFill}
              />

              <View
                style={[
                  styles.textContainer,
                  {
                    bottom: insets.bottom + 150,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.title,
                    {
                      fontSize: width < 375 ? 32 : 38,
                      lineHeight: width < 375 ? 39 : 46,
                    },
                  ]}
                >
                  {t(`onboarding.${slide.id}.title`)}
                </Text>

                <Text style={styles.description}>
                  {t(`onboarding.${slide.id}.description`)}
                </Text>
              </View>
            </ImageBackground>
          </View>
        ))}
      </Animated.ScrollView>

      {/* Header */}

      <View
        style={[
          styles.header,
          { top: insets.top + 14 },
        ]}
      >
        <View style={styles.brand}>
          <CloudSun
            size={27}
            color={colors.white}
            strokeWidth={1.6}
          />

          <Text style={styles.brandText}>
            WeatherTrip
          </Text>
        </View>

        {!isLastSlide && (
          <Pressable
            onPress={onFinish}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.skipButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.skipText}>
              {t('common.skip')}
            </Text>
          </Pressable>
        )}
      </View>

      {/* Bottom controls */}

      <View
        style={[
          styles.footer,
          { bottom: insets.bottom + 18 },
        ]}
      >
        <View style={styles.pagination}>
          {slides.map((slide, index) => {
            const inputRange = [
              (index - 1) * width,
              index * width,
              (index + 1) * width,
            ];

            const opacity = scrollX.interpolate({
              inputRange,
              outputRange: [0.25, 1, 0.25],
              extrapolate: 'clamp',
            });

            const scaleX = scrollX.interpolate({
              inputRange,
              outputRange: [0.45, 1, 0.45],
              extrapolate: 'clamp',
            });

            return (
              <Animated.View
                key={slide.id}
                style={[
                  styles.indicator,
                  {
                    opacity,
                    transform: [{ scaleX }],
                  },
                ]}
              />
            );
          })}
        </View>

        <Pressable
          onPress={handleNext}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.nextButton,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.nextText}>
            {isLastSlide
              ? t('common.start')
              : t('common.next')}
          </Text>

          <View style={styles.arrowContainer}>
            <ArrowRight
              size={21}
              color={colors.white}
              strokeWidth={1.8}
            />
          </View>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },

  background: {
    flex: 1,
  },

  header: {
    position: 'absolute',
    left: 24,
    right: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  brandText: {
    fontFamily: typography.fonts.semiBold,
    fontSize: 20,
    color: colors.white,
    letterSpacing: -0.8,
  },

  skipButton: {
    backgroundColor: 'rgba(20,20,20,0.28)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    paddingHorizontal: 17,
    paddingVertical: 11,
    borderRadius: 30,
  },

  skipText: {
    color: colors.white,
    fontFamily: typography.fonts.medium,
    fontSize: 14,
  },

  textContainer: {
    position: 'absolute',
    left: 24,
    right: 24,
    gap: 16,
  },

  title: {
    color: colors.white,
    fontFamily: typography.fonts.semiBold,
    letterSpacing: -1.6,
  },

  description: {
    fontFamily: typography.fonts.regular,
    fontSize: 16,
    lineHeight: 25,
    color: '#D0D0D0',
    maxWidth: 350,
    letterSpacing: -0.2,
  },

  footer: {
    position: 'absolute',
    left: 24,
    right: 24,
    gap: 28,
  },

  pagination: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 2,
  },

  indicator: {
    height: 4,
    width: 32,
    borderRadius: 10,
    backgroundColor: colors.primary,
  },

  nextButton: {
    minHeight: 62,
    borderRadius: 34,
    backgroundColor: colors.white,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingLeft: 26,
    paddingRight: 8,
    paddingVertical: 8,
  },

  nextText: {
    fontFamily: typography.fonts.semiBold,
    color: colors.black,
    fontSize: 17,
    letterSpacing: -0.5,
  },

  arrowContainer: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },

  pressed: {
    opacity: 0.8,
    transform: [{ scale: 0.98 }],
  },
});