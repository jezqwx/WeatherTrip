import { createContext, useContext, useState, useCallback, type PropsWithChildren } from "react";
import { weatherDay } from "../utils/weatherView";
import { MoodContext, moodFor } from "../theme/weatherMood";
import { cityId } from "../services/storage";
import { WeatherMotion } from "../components/weather/WeatherMotion";
import { useWeather } from "../hooks/useWeather";
import { fetchForecast } from "../services/weather/forecastApi";
import { useAppSelector } from "../store/hooks";
import { selectAutoLocation, selectSelectedCity } from "../store/selectors";
import { workspaceActions } from "../store/workspaceAdapter";

const WeatherContext = createContext<ReturnType<typeof useWeather> & {
  view: ReturnType<typeof weatherDay> | undefined;
  chooseDay: (time?: string) => void;
} | null>(null);

export function WeatherProvider({ children }: PropsWithChildren) {
  const selected = useAppSelector(selectSelectedCity);
  const automatic = useAppSelector(selectAutoLocation);
  const weather = useWeather(selected, automatic, workspaceActions.home.select, fetchForecast);
  const city = selected ? cityId(selected) : "";
  const [choice, setChoice] = useState<{ city: string; time?: string }>({ city });
  if (choice.city !== city) setChoice({ city });
  const chooseDay = useCallback((time?: string) => setChoice({ city, time }), [city]);
  const value = weather.report?.value;
  const view = value ? weatherDay(value, choice.city === city ? choice.time : undefined) : undefined;
  const visual = view?.visual ?? "ambient";
  const mood = moodFor(visual);
  return <WeatherContext.Provider value={{ ...weather, view, chooseDay }}>
    <MoodContext.Provider value={mood}>
      <WeatherMotion city={city} mood={mood} visual={visual} refreshing={weather.report?.refreshing}>
        {children}
      </WeatherMotion>
    </MoodContext.Provider>
  </WeatherContext.Provider>;
}

export function useWeatherContext() {
  const weather = useContext(WeatherContext);
  if (!weather) throw Error("WeatherProvider is missing");
  return weather;
}
