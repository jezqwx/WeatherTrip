import React from 'react';
import { Animated, StyleSheet } from 'react-native';

import Svg, {
  Defs,
  RadialGradient,
  Stop,
  Rect,
} from 'react-native-svg';

import { usePaletteOpacity } from './WeatherMotion';

import { useTone } from '../qa/Glass';

const daylight = {
  sunny: ['#FFBD82', '#FFCE9F', '#FFE2C8', '#FAF2EB'],
  cloudy: ['#B7CBE1', '#CEDBE6', '#E7E9EA', '#FAF2EB'],
  rainy: ['#95BCD9', '#BAD1E7', '#DCE5F0', '#FAF2EB'],
  snowy: ['#E9F7FF', '#D1E9FF', '#E7F1FA', '#FAF2EB'],
};

const palettes = {
  sunny: ['#FFAB58', '#FF6D29', '#A23813', '#381810'],
  cloudy: ['#ADBACA', '#687C95', '#34465C', '#19212D'],
  rainy: ['#789DD1', '#365B92', '#233A68', '#101C32'],
  snowy: ['#D8E8F4', '#91AEC5', '#536F89', '#263746'],
};

export default function WeatherBackground() {
  const tone = useTone();
  const opacity = usePaletteOpacity();
  const { mood } = tone;
  const kind = mood === "snow" ? "snowy" : mood === "rain" ? "rainy" : mood === "clear" ? "sunny" : "cloudy";
  const extra = mood === "night" || mood === "storm" || mood === "fog";
  const palette = !extra ? (tone.dark ? palettes : daylight)[kind] : tone.dark
    ? [tone.palette.deep, tone.palette.shadow, tone.palette.shadow, "#161316"]
    : [tone.palette.wash, tone.palette.wash, "#E6E6ED", tone.canvas];

  return (
    <Animated.View key={String(mood) + tone.dark}
      pointerEvents="none"
      style={[styles.container, { opacity }, !tone.dark && { backgroundColor: tone.canvas }]}
    >
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient
            id="weatherGlow"
            cx="50%"
            cy="24%"
            rx="90%"
            ry="70%"
          >
            <Stop
              offset="0%"
              stopColor={palette[0]}
              stopOpacity={0.95}
            />

            <Stop
              offset="25%"
              stopColor={palette[1]}
              stopOpacity={0.9}
            />

            <Stop
              offset="53%"
              stopColor={palette[2]}
              stopOpacity={0.65}
            />

            <Stop
              offset="78%"
              stopColor={palette[3]}
              stopOpacity={0.4}
            />

            <Stop
              offset="100%"
              stopColor={tone.dark ? "#0E0E0E" : tone.canvas}
              stopOpacity={0}
            />
          </RadialGradient>
        </Defs>

        <Rect
          width="100%"
          height="100%"
          fill="url(#weatherGlow)"
        />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 600,
    backgroundColor: '#0E0E0E',
  },
});
