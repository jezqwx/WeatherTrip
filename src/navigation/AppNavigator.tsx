import { StatusBar } from 'expo-status-bar';
import { useTone } from '../components/qa/Glass';

import React from 'react';

import {
  NavigationContainer,
  DarkTheme, DefaultTheme,
} from '@react-navigation/native';

import {
  createNativeStackNavigator,
} from '@react-navigation/native-stack';

import BottomTabNavigator from './BottomTabNavigator';

import SearchScreen from '../screens/search/SearchScreen';
import { EditTripScreen } from '../screens/trips/CreateTripScreen';
import PackingListScreen from '../screens/trips/PackingListScreen';

import type { RootStackParamList } from './navigationTypes';

import { colors } from '../theme';

const Stack = createNativeStackNavigator<RootStackParamList>();

const navigationTheme = {
  ...DarkTheme,

  colors: {
    ...DarkTheme.colors,
    background: colors.background,
    card: colors.surface,
    text: colors.white,
    primary: colors.primary,
    border: colors.border,
  },
};

export default function AppNavigator() {
  const tone = useTone();
  const theme = tone.dark ? { ...navigationTheme, colors: { ...navigationTheme.colors, primary: tone.accent } } : { ...DefaultTheme, colors: {
    ...DefaultTheme.colors, background: tone.canvas, card: tone.canvas,
    primary: tone.accent, text: tone.ink, border: tone.line,
  } };
  return (
    <>
      <StatusBar style={tone.dark ? 'light' : 'dark'}/>
      <NavigationContainer theme={theme}>
        <Stack.Navigator
          screenOptions={{
            headerShown: false,
            animation: 'slide_from_right',
            contentStyle: {
              backgroundColor: theme.colors.background,
            },
          }}
        >
          <Stack.Screen
            name="Main"
            component={BottomTabNavigator}
          />

          <Stack.Screen
            name="Search"
            component={SearchScreen}
          />

          <Stack.Screen name="EditTrip" component={EditTripScreen} />
          <Stack.Screen
            name="PackingList"
            component={PackingListScreen}
          />
        </Stack.Navigator>
      </NavigationContainer>
    </>
  );
}
