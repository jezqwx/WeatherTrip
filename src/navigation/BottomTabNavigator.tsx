import React from 'react';

import {
  View,
  StyleSheet,
} from 'react-native';

import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';

import {
  CloudSun,
  Heart,
  Plus,
  BriefcaseBusiness,
  Settings,
} from 'lucide-react-native';

import WeatherScreen from '../screens/weather/WeatherScreen';
import FavoritesScreen from '../screens/favorites/FavoritesScreen';
import TripsScreen from '../screens/trips/TripsScreen';
import CreateTripScreen from '../screens/trips/CreateTripScreen';
import SettingsScreen from '../screens/settings/SettingsScreen';

import type { BottomTabParamList } from './navigationTypes';

import { useTone } from '../components/qa/Glass';


const Tab = createBottomTabNavigator<BottomTabParamList>();

export default function BottomTabNavigator() {
  const tone = useTone();
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      initialRouteName="Weather"
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: false,
        tabBarHideOnKeyboard: true,

        tabBarActiveTintColor: tone.accent,
        tabBarInactiveTintColor: tone.dark ? '#858585' : tone.muted,

        tabBarStyle: {
          backgroundColor: tone.dark ? '#111111' : tone.canvas,
          height: 68 + insets.bottom,
          paddingBottom: insets.bottom,
          paddingTop: 8,
          borderTopWidth: 1,
          borderTopColor: tone.dark ? 'rgba(255,255,255,0.06)' : tone.line,
          elevation: 0,
        },

        tabBarItemStyle: {
          justifyContent: 'center',
          alignItems: 'center',
        },
      }}
    >
      <Tab.Screen
        name="Weather"
        component={WeatherScreen}
        options={{
          tabBarIcon: ({ color, focused }) => (
            <CloudSun
              size={26}
              color={color}
              strokeWidth={focused ? 2 : 1.5}
            />
          ),
        }}
      />

      <Tab.Screen
        name="Favorites"
        component={FavoritesScreen}
        options={{
          tabBarIcon: ({ color, focused }) => (
            <Heart
              size={24}
              color={color}
              strokeWidth={focused ? 2 : 1.5}
              fill={focused ? color : 'transparent'}
            />
          ),
        }}
      />

      <Tab.Screen
        name="CreateTrip"
        component={CreateTripScreen}
        options={{
          tabBarIcon: ({ focused }) => (
            <View style={styles.createWrapper}>
              <LinearGradient
                colors={[tone.palette.glow, tone.palette.primary]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[
                  styles.createButton,
                  { shadowColor: tone.palette.primary },
                  focused && styles.createActive,
                ]}
              >
                <Plus
                  size={27}
                  color={tone.dark ? tone.onActive : "#161316"}
                  strokeWidth={2}
                />
              </LinearGradient>
            </View>
          ),
        }}
      />

      <Tab.Screen
        name="Trips"
        component={TripsScreen}
        options={{
          tabBarIcon: ({ color, focused }) => (
            <BriefcaseBusiness
              size={24}
              color={color}
              strokeWidth={focused ? 2 : 1.5}
            />
          ),
        }}
      />

      <Tab.Screen
        name="Settings"
        component={SettingsScreen}
        options={{
          tabBarIcon: ({ color, focused }) => (
            <Settings
              size={24}
              color={color}
              strokeWidth={focused ? 2 : 1.5}
            />
          ),
        }}
      />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  createWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },

  createButton: {
    width: 58,
    height: 44,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',


    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 4,
  },

  createActive: {
    transform: [{ scale: 1.08 }],
  },
});
