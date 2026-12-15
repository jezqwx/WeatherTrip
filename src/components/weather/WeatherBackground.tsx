import React from 'react';
import { View, StyleSheet } from 'react-native';

import Svg, {
  Defs,
  RadialGradient,
  Stop,
  Rect,
} from 'react-native-svg';

import type {
  WeatherCondition,
} from '../../constants/mockWeather';

type Props = {
  condition: WeatherCondition;
};

const palettes = {
  sunny: ['#FFAB58', '#FF6D29', '#A23813', '#381810'],
  cloudy: ['#ADBACA', '#687C95', '#34465C', '#19212D'],
  rainy: ['#789DD1', '#365B92', '#233A68', '#101C32'],
  snowy: ['#D8E8F4', '#91AEC5', '#536F89', '#263746'],
};

export default function WeatherBackground({
  condition,
}: Props) {
  const palette = palettes[condition];

  return (
    <View
      pointerEvents="none"
      style={styles.container}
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
              stopColor="#0E0E0E"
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
    </View>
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