import { WeatherEffect } from '../../components/weather/WeatherMotion';
import React, { useEffect, useState } from 'react';

import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
} from 'react-native';

import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';

import type {
  NativeStackNavigationProp,
} from '@react-navigation/native-stack';

import { useTranslation } from 'react-i18next';

import {
  CloudSun,
  Heart, LocateFixed, RefreshCw, Settings,
  Wind,
  Droplets,
  Umbrella,
  MapPin,
  ChevronDown,
  ArrowUp,
  ArrowDown,
} from 'lucide-react-native';

import WeatherBackground from '../../components/weather/WeatherBackground';

import { WeatherIcon } from '../../components/WeatherStatus';
import { Fade, IconButton, Label, row, useTone } from '../../components/qa/Glass';
import { degrees } from '../../components/qa/forecast';
import { useWeatherContext } from '../../providers/WeatherProvider';
import { useAppSelector } from '../../store/hooks';
import { selectLocal } from '../../store/selectors';
import { workspaceActions } from '../../store/workspaceAdapter';
import { cityId } from '../../services/storage';
import { conditionText, summary, weatherDay } from '../../utils/weatherView';

import { colors, typography } from '../../theme';

import type {
  RootStackParamList,
} from '../../navigation/navigationTypes';

export default function WeatherScreen() {
  const insets = useSafeAreaInsets();

  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const { i18n, t } = useTranslation();
  const { selected, favorites, settings } = useAppSelector(selectLocal);
  const { report, online, retry, detect, busy, notice, openSettings, view: activeView, chooseDay } = useWeatherContext();
  useEffect(() => navigation.addListener?.('blur', () => chooseDay()), [navigation, chooseDay]);
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => tick(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);
  const key = selected ? cityId(selected) : '';
  const favorite = favorites.some(c => cityId(c) === key);
  const value = report?.value;
  const view = activeView ?? (value && weatherDay(value));
  const weather = view?.reading;
  const temp = (n?: number) => n === undefined ? '—' : degrees(n, settings.units);
  const tone = useTone();
  const surface = tone.dark ? undefined : { backgroundColor: tone.glass, borderColor: tone.line, borderWidth: 1 };
  const ink = !tone.dark && { color: tone.ink };
  const muted = !tone.dark && { color: tone.muted };
  const line = !tone.dark && { backgroundColor: tone.line };
  const headerColor = tone.ink;
  const gpsError = !!notice && !busy && notice !== 'Местоположение определено';
  const loading = busy || report?.refreshing || (selected && !report);
  const status = loading ? t('ui.loading') : !selected ? t('ui.pick')
    : summary(t, value, Math.max(value?.updated ?? 0, now), report?.source === 'api');

  return (
    <View style={[styles.container, !tone.dark && { backgroundColor: tone.canvas }]}>
      {view ? <WeatherBackground /> : null}
      <WeatherEffect/>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        bounces={false}
      >
        <>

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
                color={headerColor}
                strokeWidth={1.7}
              />

              <Text style={[styles.brandText, ink]}>
                WeatherTrip
              </Text>
            </View>

            <Pressable
              onPress={() => navigation.navigate('Search')}
              style={[styles.locationButton, !tone.dark && { backgroundColor: tone.glass, borderColor: tone.line }]}
            >
              <MapPin
                size={15}
                color={headerColor}
                strokeWidth={1.8}
              />

              <Text numberOfLines={1} style={[styles.locationText, ink]}>
                {selected?.name ?? t('ui.search')}
              </Text>

              <ChevronDown
                size={15}
                color={headerColor}
              />
            </Pressable>
          </View>

          <View style={[row, { justifyContent: 'center' }]}>
            <IconButton icon={LocateFixed} label={t('ui.gps')} bare on={busy} onPress={() => void detect()} />
            {selected && <IconButton icon={Heart} bare on={favorite}
              label={t(favorite ? 'ui.unlike' : 'ui.like')} onPress={() => workspaceActions.favorites.toggle(selected)} />}
            {selected && !loading && online && <IconButton icon={RefreshCw} bare label={t('ui.retry')} onPress={retry} />}
            {gpsError && <IconButton icon={Settings} bare label={t('ui.access')} onPress={() => void openSettings()} />}
          </View>
          {loading && <ActivityIndicator color={tone.ink} accessibilityLabel={t("ui.loading")}/>}
          <Label style={styles.status}>{[
            online === false && t('ui.offline'), status,
            !loading && online && report && report.source !== 'api' && t('ui.refreshError'),
            report?.source === 'api' && report.warning && t('ui.notSaved'),
            gpsError && t('ui.gpsError'),
          ].filter(Boolean).join(' · ')}</Label>
          </>

        {view && value && weather && <>
          {/* CALENDAR */}

          <View style={styles.calendar}>
            {value.data.daily.map((item, index) => {
              const active = view.day === item;

              const weekday = new Date(item.time.slice(0, 10))
                .toLocaleDateString(i18n.language, {
                  timeZone: 'UTC',
                  weekday: 'short',
                })
                .replace('.', '');

              return (
                <Pressable
                  key={item.time + index}
                  onPress={() => chooseDay(item.time)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={styles.dayItem}
                >
                  <View
                    style={[
                      styles.dayCircle,
                      !tone.dark && { backgroundColor: tone.glass },
                      active && styles.activeDayCircle,
                      active && { borderColor: tone.active, backgroundColor: tone.active },
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayNumber,
                        active && styles.activeDayText,
                        active ? { color: tone.onActive } : muted,
                      ]}
                    >
                      {Number(item.time.slice(8, 10))}
                    </Text>
                  </View>

                  <Text
                    style={[
                      styles.weekday,
                      active && styles.activeDayText,
                      active ? { color: tone.dark ? tone.ink : tone.accent } : muted,
                    ]}
                  >
                    {weekday}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* TEMPERATURE */}

          <Fade key={key + view.day.time} style={styles.weatherHero}>
            <Text style={[styles.feelsLike, muted]}>{view.isCurrent ? weather.time.slice(11, 16) : t('ui.maximum')}</Text>
            <WeatherIcon code={weather.code} isDay={weather.isDay} size={48} tint={tone.ink}
              description={conditionText(t, weather.code)} />

            <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.temperature, ink]}>
              {temp(weather.temp)}
            </Text>

            <Text style={[styles.condition, ink]}>
              {conditionText(t, weather.code)}
            </Text>

            <Text style={[styles.feelsLike, muted]}>
              {t('ui.feels')} {view.isCurrent ? temp(weather.feelsLike)
                : temp(view.day.feelsLikeMin) + ' … ' + temp(view.day.feelsLikeMax)}
            </Text>

            <View style={styles.temperatureRange}>
              <View style={styles.rangeItem}>
                <ArrowUp
                  size={16}
                  color={tone.ink}
                />

                <Text style={[styles.rangeText, ink]}>
                  {temp(view.day.max)}
                </Text>
              </View>

              <View style={[styles.separator, line]} />

              <View style={styles.rangeItem}>
                <ArrowDown
                  size={16}
                  color={tone.ink}
                />

                <Text style={[styles.rangeText, ink]}>
                  {temp(view.day.min)}
                </Text>
              </View>
            </View>
          </Fade>

          {/* HOURLY FORECAST */}

          <View style={[styles.forecastSection, surface]}>
            <Text style={[styles.sectionTitle, { color: tone.ink }]}>
              {t('ui.hourly')}
            </Text>

            <ScrollView
              key={key + view.day.time}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.hourlyList}
            >
              {!view.hours.length && <Label soft>{t('ui.noHours')}</Label>}
              {view.hours.map((item, index) => (
                <View
                  key={item.time + index}
                  style={styles.hourItem}
                >
                  <Text style={[styles.hourText, { color: tone.muted }]}>
                    {item.time.slice(11, 16)}
                  </Text>

                  <WeatherIcon size={24} tint={tone.ink} code={item.code} isDay={item.isDay}
                    description={conditionText(t, item.code)} />

                  <Text style={[styles.hourTemperature, { color: tone.ink }]}>
                    {temp(item.temp)}
                  </Text>
                </View>
              ))}
            </ScrollView>
          </View>

          {/* WEATHER DETAILS */}

          <View style={[styles.details, surface]}>
            <View style={styles.detailItem}>
              <Wind
                size={23}
                color={tone.muted}
                strokeWidth={1.5}
              />

              <Text style={[styles.detailValue, { color: tone.ink }]}>
                {view.wind === undefined ? '—' : view.wind + ' ' + t('ui.speed')}
              </Text>

              <Text style={[styles.detailLabel, { color: tone.muted }]}>
                {t(view.isCurrent ? 'ui.wind' : 'ui.maxWind')}
              </Text>
            </View>

            <View style={[styles.verticalLine, line]} />

            <View style={styles.detailItem}>
              <Droplets
                size={23}
                color={tone.muted}
                strokeWidth={1.5}
              />

              <Text style={[styles.detailValue, { color: tone.ink }]}>
                {weather.humidity === undefined ? '—' : weather.humidity + '%'}
              </Text>

              <Text style={[styles.detailLabel, { color: tone.muted }]}>
                {t('ui.humidity')}
              </Text>
            </View>

            <View style={[styles.verticalLine, line]} />

            <View style={styles.detailItem}>
              <Umbrella
                size={23}
                color={tone.muted}
                strokeWidth={1.5}
              />

              <Text style={[styles.detailValue, { color: tone.ink }]}>
                {view.chance === undefined ? '—' : view.chance + '%'}
              </Text>

              <Text style={[styles.detailLabel, { color: tone.muted }]}>
                {t('ui.rain')}{view.amount !== undefined && ' · ' + view.amount + ' ' + t('ui.mm')}
              </Text>
            </View>
          </View>
          </>}
        {!!value && <Text style={[styles.status, { marginTop: 16, color: tone.muted }]}>Open-Meteo · {value.data.timezone ?? value.city.name}</Text>}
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

  status: { textAlign: 'center', fontSize: 13, fontFamily: typography.fonts.medium, marginHorizontal: 20 },
  locationButton: {
    flexShrink: 1,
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
    flexShrink: 1,
    fontFamily: typography.fonts.medium,
    fontSize: 13,
    color: '#FFFFFF',
  },

  calendar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 16,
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
    textAlign: 'center',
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
