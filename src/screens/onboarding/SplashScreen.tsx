import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Easing,
} from 'react-native';
import Svg, {
  Defs,
  RadialGradient,
  Stop,
  Rect,
} from 'react-native-svg';
import { CloudSun } from 'lucide-react-native';

import { colors, typography } from '../../theme';

export default function SplashScreen() {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(20)).current;
  const glow = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const entrance = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 1100,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),

      Animated.timing(translateY, {
        toValue: 0,
        duration: 1200,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);

    const breathing = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, {
          toValue: 1,
          duration: 3000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(glow, {
          toValue: 0.55,
          duration: 3000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    entrance.start();
    breathing.start();

    return () => {
      entrance.stop();
      breathing.stop();
    };
  }, [opacity, translateY, glow]);

  return (
    <View style={styles.container}>
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { opacity: glow }]}
      >
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient
              id="orangeGlow"
              cx="48%"
              cy="32%"
              rx="85%"
              ry="52%"
            >
              <Stop offset="0%" stopColor="#FF843D" stopOpacity={0.95} />
              <Stop offset="25%" stopColor="#FF6D29" stopOpacity={0.75} />
              <Stop offset="55%" stopColor="#9B3918" stopOpacity={0.45} />
              <Stop offset="80%" stopColor="#452016" stopOpacity={0.25} />
              <Stop offset="100%" stopColor="#0E0E0E" stopOpacity={0} />
            </RadialGradient>
          </Defs>

          <Rect
            width="100%"
            height="100%"
            fill="url(#orangeGlow)"
          />
        </Svg>
      </Animated.View>

      <Animated.View
        style={[
          styles.content,
          {
            opacity,
            transform: [{ translateY }],
          },
        ]}
      >
        <CloudSun
          size={62}
          color={colors.white}
          strokeWidth={1.3}
        />

        <Text style={styles.logo}>WeatherTrip</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },

  content: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },

  logo: {
    fontFamily: typography.fonts.semiBold,
    fontSize: 40,
    letterSpacing: -2,
    color: colors.white,
  },
});