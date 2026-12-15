import React from 'react';

import {
  NavigationContainer,
  DarkTheme,
} from '@react-navigation/native';

import {
  createNativeStackNavigator,
} from '@react-navigation/native-stack';

import BottomTabNavigator from './BottomTabNavigator';

import SearchScreen from '../screens/search/SearchScreen';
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
  return (
    <NavigationContainer theme={navigationTheme}>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
          contentStyle: {
            backgroundColor: colors.background,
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

        <Stack.Screen
          name="PackingList"
          component={PackingListScreen}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}