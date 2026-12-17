import React, { useState } from 'react';

import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
} from 'react-native';

import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';

import type {
  NativeStackNavigationProp,
} from '@react-navigation/native-stack';

import { useTranslation } from 'react-i18next';

import {
  CloudSun,
  Cloud,
  CloudRain,
  Snowflake,
  Sun,
  Wind,
  Droplets,
  Umbrella,
  MapPin,
  ChevronDown,
  ArrowUp,
  ArrowDown,
} from 'lucide-react-native';

import WeatherBackground from '../../components/weather/WeatherBackground';

import {
  mockWeather,
  hourlyWeather,
} from '../../constants/mockWeather';

import { colors, typography } from '../../theme';

import type {
  RootStackParamList,
} from '../../navigation/navigationTypes';

const weatherIcons = {
  sunny: Sun,
  cloudy: Cloud,
  rainy: CloudRain,
  snowy: Snowflake,
};

const translations = {
  ru: {
    sunny: 'Солнечно',
    cloudy: 'Облачно',
    rainy: 'Дождь',
    snowy: 'Снег',
    feels: 'Ощущается как',
    hourly: 'По часам',
    wind: 'Ветер',
    humidity: 'Влажность',
    rain: 'Осадки',
    speed: 'м/с',
    city: 'Алматы',
  },

  kk: {
    sunny: 'Күн ашық',
    cloudy: 'Бұлтты',
    rainy: 'Жаңбыр',
    snowy: 'Қар',
    feels: 'Сезілуі',
    hourly: 'Сағат бойынша',
    wind: 'Жел',
    humidity: 'Ылғалдылық',
    rain: 'Жауын-шашын',
    speed: 'м/с',
    city: 'Алматы',
  },

  en: {
    sunny: 'Sunny',
    cloudy: 'Cloudy',
    rainy: 'Rainy',
    snowy: 'Snowy',
    feels: 'Feels like',
    hourly: 'Hourly forecast',
    wind: 'Wind',
    humidity: 'Humidity',
    rain: 'Precipitation',
    speed: 'm/s',
    city: 'Almaty',
  },
};

export default function WeatherScreen() {
  const insets = useSafeAreaInsets();

  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const { i18n } = useTranslation();

  const [selectedDay, setSelectedDay] = useState(0);

  const language =
    i18n.language === 'kk'
      ? 'kk'
      : i18n.language === 'en'
      ? 'en'
      : 'ru';

  const text = translations[language];

  const weather = mockWeather[selectedDay];

  const WeatherIcon = weatherIcons[weather.condition];

  return (
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        bounces={false}
      >
        <WeatherBackground condition={weather.condition} />

        {/* HEADER */}

        <View
          style={[
            styles.header,
            { paddingTop: insets.top + 18 },
          ]}
        >
          <View style={styles.brand}>
            <CloudSun
              size={26}
              color="#FFFFFF"
              strokeWidth={1.7}
            />

            <Text style={styles.brandText}>
              WeatherTrip
            </Text>
          </View>

          <Pressable
            onPress={() => navigation.navigate('Search')}
            style={styles.locationButton}
          >
            <MapPin
              size={15}
              color="#FFFFFF"
              strokeWidth={1.8}
            />

            <Text style={styles.locationText}>
              {text.city}
            </Text>

            <ChevronDown
              size={15}
              color="#FFFFFF"
            />
          </Pressable>
        </View>

        {/* CALENDAR */}

        <View style={styles.calendar}>
          {mockWeather.map((item, index) => {
            const active = selectedDay === index;

            const weekday = item.date
              .toLocaleDateString(language, {
                weekday: 'short',
              })
              .replace('.', '');

            return (
              <Pressable
                key={item.id}
                onPress={() => setSelectedDay(index)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={styles.dayItem}
              >
                <View
                  style={[
                    styles.dayCircle,
                    active && styles.activeDayCircle,
                  ]}
                >
                  <Text
                    style={[
                      styles.dayNumber,
                      active && styles.activeDayText,
                    ]}
                  >
                    {item.date.getDate()}
                  </Text>
                </View>

                <Text
                  style={[
                    styles.weekday,
                    active && styles.activeDayText,
                  ]}
                >
                  {weekday}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* TEMPERATURE */}

        <View style={styles.weatherHero}>
          <WeatherIcon
            size={48}
            strokeWidth={1.3}
            color="#FFFFFF"
          />

          <Text style={styles.temperature}>
            {weather.temperature}°
          </Text>

          <Text style={styles.condition}>
            {text[weather.condition]}
          </Text>

          <Text style={styles.feelsLike}>
            {text.feels} {weather.feelsLike}°
          </Text>

          <View style={styles.temperatureRange}>
            <View style={styles.rangeItem}>
              <ArrowUp
                size={16}
                color="#FFFFFF"
              />

              <Text style={styles.rangeText}>
                {weather.max}°
              </Text>
            </View>

            <View style={styles.separator} />

            <View style={styles.rangeItem}>
              <ArrowDown
                size={16}
                color="#FFFFFF"
              />

              <Text style={styles.rangeText}>
                {weather.min}°
              </Text>
            </View>
          </View>
        </View>

        {/* HOURLY FORECAST */}

        <View style={styles.forecastSection}>
          <Text style={styles.sectionTitle}>
            {text.hourly}
          </Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.hourlyList}
          >
            {hourlyWeather.map((item) => (
              <View
                key={item.time}
                style={styles.hourItem}
              >
                <Text style={styles.hourText}>
                  {item.time}
                </Text>

                <WeatherIcon
                  size={24}
                  color="#FFFFFF"
                  strokeWidth={1.5}
                />

                <Text style={styles.hourTemperature}>
                  {weather.temperature + item.offset}°
                </Text>
              </View>
            ))}
          </ScrollView>
        </View>

        {/* WEATHER DETAILS */}

        <View style={styles.details}>
          <View style={styles.detailItem}>
            <Wind
              size={23}
              color="#BABABA"
              strokeWidth={1.5}
            />

            <Text style={styles.detailValue}>
              {weather.wind} {text.speed}
            </Text>

            <Text style={styles.detailLabel}>
              {text.wind}
            </Text>
          </View>

          <View style={styles.verticalLine} />

          <View style={styles.detailItem}>
            <Droplets
              size={23}
              color="#BABABA"
              strokeWidth={1.5}
            />

            <Text style={styles.detailValue}>
              {weather.humidity}%
            </Text>

            <Text style={styles.detailLabel}>
              {text.humidity}
            </Text>
          </View>

          <View style={styles.verticalLine} />

          <View style={styles.detailItem}>
            <Umbrella
              size={23}
              color="#BABABA"
              strokeWidth={1.5}
            />

            <Text style={styles.detailValue}>
              {weather.rain}%
            </Text>

            <Text style={styles.detailLabel}>
              {text.rain}
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },

  scrollContent: {
    paddingBottom: 32,
  },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
  },

  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },

  brandText: {
    fontFamily: typography.fonts.semiBold,
    fontSize: 20,
    letterSpacing: -0.8,
    color: '#FFFFFF',
  },

  locationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderRadius: 30,
    backgroundColor: 'rgba(255,255,255,0.13)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },

  locationText: {
    fontFamily: typography.fonts.medium,
    fontSize: 13,
    color: '#FFFFFF',
  },

  calendar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 34,
    paddingHorizontal: 16,
  },

  dayItem: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
  },

  dayCircle: {
    width: 38,
    height: 38,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },

  activeDayCircle: {
    backgroundColor: 'rgba(255,255,255,0.24)',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },

  dayNumber: {
    fontFamily: typography.fonts.semiBold,
    color: 'rgba(255,255,255,0.8)',
    fontSize: 14,
  },

  weekday: {
    fontFamily: typography.fonts.regular,
    fontSize: 12,
    color: 'rgba(255,255,255,0.7)',
    textTransform: 'capitalize',
  },

  activeDayText: {
    color: '#FFFFFF',
    fontFamily: typography.fonts.semiBold,
  },

  weatherHero: {
    alignItems: 'center',
    marginTop: 38,
    marginBottom: 40,
  },

  temperature: {
    fontFamily: typography.fonts.light,
    fontSize: 110,
    lineHeight: 136,
    letterSpacing: -7,
    color: '#FFFFFF',
  },

  condition: {
    fontFamily: typography.fonts.medium,
    fontSize: 24,
    letterSpacing: -0.7,
    color: '#FFFFFF',
  },

  feelsLike: {
    fontFamily: typography.fonts.regular,
    fontSize: 15,
    marginTop: 8,
    color: 'rgba(255,255,255,0.7)',
  },

  temperatureRange: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    marginTop: 18,
  },

  rangeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },

  rangeText: {
    fontFamily: typography.fonts.medium,
    fontSize: 16,
    color: '#FFFFFF',
  },

  separator: {
    width: 1,
    height: 15,
    backgroundColor: 'rgba(255,255,255,0.25)',
  },

  forecastSection: {
    marginHorizontal: 16,
    backgroundColor: '#171717',
    borderRadius: 26,
    paddingVertical: 20,
  },

  sectionTitle: {
    fontFamily: typography.fonts.semiBold,
    fontSize: 17,
    color: '#FFFFFF',
    marginBottom: 20,
    paddingHorizontal: 20,
    letterSpacing: -0.4,
  },

  hourlyList: {
    paddingHorizontal: 16,
    gap: 14,
  },

  hourItem: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    minWidth: 52,
  },

  hourText: {
    color: '#A5A5A5',
    fontFamily: typography.fonts.regular,
    fontSize: 13,
  },

  hourTemperature: {
    fontFamily: typography.fonts.semiBold,
    fontSize: 17,
    color: '#FFFFFF',
  },

  details: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 16,
    marginTop: 14,
    backgroundColor: '#171717',
    borderRadius: 26,
    paddingVertical: 22,
    paddingHorizontal: 10,
  },

  detailItem: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
  },

  detailValue: {
    fontFamily: typography.fonts.semiBold,
    fontSize: 18,
    color: '#FFFFFF',
  },

  detailLabel: {
    fontFamily: typography.fonts.regular,
    fontSize: 12,
    color: '#A5A5A5',
    textAlign: 'center',
  },

  verticalLine: {
    height: 48,
    width: 1,
    backgroundColor: '#303030',
  },
});