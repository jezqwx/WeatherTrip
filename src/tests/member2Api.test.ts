import db from "@react-native-async-storage/async-storage";
import { load } from "../services/offline";
import { forecast } from "../services/storage";
import { fetchForecast, forecastUrl } from "../services/weather/forecastApi";

jest.mock("@react-native-async-storage/async-storage", () =>
  jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);
jest.mock("@react-native-community/netinfo", () => ({}));
jest.mock("expo-location", () => ({}));

const city = { name: "Almaty", latitude: 43.238, longitude: 76.945 };
const units = {
  time: "iso8601", temperature_2m: "°C", apparent_temperature: "°C",
  relative_humidity_2m: "%", wind_speed_10m: "m/s", precipitation: "mm",
  weather_code: "wmo code", is_day: "",
};
const week = (n: number) => Array.from({ length: 7 }, () => n);
const dates = ["2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03",
  "2027-01-04", "2027-01-05", "2027-01-06"];
const hours = dates.flatMap((date) =>
  Array.from({ length: 24 }, (_, i) => date + "T" + String(i).padStart(2, "0") + ":00"),
);

// Build every column from the same timeline so coverage tests isolate missing rows.
function hourly(time: string[]) {
  const hour = time.map((t) => Number(t.slice(11, 13)));
  const temperature = hour.map((h) => -10 - Math.abs(h - 14) * 0.5);
  return {
    time,
    temperature_2m: temperature,
    weather_code: hour.map((h) => h < 19 ? 2 : 45),
    precipitation_probability: time.map((t): number | null =>
      t === "2026-12-31T19:00" ? 0 : 70),
    is_day: hour.map((h) => h === 2 ? null : Number(h >= 8 && h < 17)),
    apparent_temperature: temperature.map((t, i) => i === 0 ? null : t - 4),
    wind_speed_10m: hour.map(() => 2),
    relative_humidity_2m: hour.map(() => 90),
    precipitation: hour.map((h) => h === 7 ? 2 : 0),
  };
}

function sample() {
  return {
    timezone: "Asia/Almaty",
    current_units: { ...units },
    hourly_units: { ...units, precipitation_probability: "%" },
    daily_units: {
      time: "iso8601", temperature_2m_min: "°C", temperature_2m_max: "°C",
      apparent_temperature_min: "°C", apparent_temperature_max: "°C",
      precipitation_sum: "mm", precipitation_probability_max: "%",
      wind_speed_10m_max: "m/s", weather_code: "wmo code",
    },
    current: {
      time: "2026-12-31T19:15", temperature_2m: -15, weather_code: 45,
      apparent_temperature: -19.8, relative_humidity_2m: 90,
      wind_speed_10m: 2.09, precipitation: 0, is_day: 0,
    },
    hourly: hourly([...hours]),
    daily: {
      time: [...dates],
      temperature_2m_min: week(-20), temperature_2m_max: week(-10),
      apparent_temperature_min: week(-25), apparent_temperature_max: week(-12),
      precipitation_sum: week(2), precipitation_probability_max: week(100),
      wind_speed_10m_max: week(4), weather_code: week(71),
    },
  };
}
function respond(data: unknown, status = 200) {
  return jest.spyOn(globalThis, "fetch").mockResolvedValueOnce(
    new Response(JSON.stringify(data), { status }),
  );
}
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test("requests the forecast endpoint with coordinates, units and all fields", () => {
  const url = new URL(forecastUrl({ ...city, longitude: -76.945 }));
  expect(url.origin + url.pathname).toBe("https://api.open-meteo.com/v1/forecast");
  const params = url.searchParams;
  expect(params.get("latitude")).toBe("43.238");
  expect(params.get("longitude")).toBe("-76.945");
  expect(params.get("forecast_days")).toBe("7");
  expect(params.get("timezone")).toBe("auto");
  expect(params.get("temperature_unit")).toBe("celsius");
  expect(params.get("wind_speed_unit")).toBe("ms");
  expect(params.get("precipitation_unit")).toBe("mm");
  for (const key of ["current", "hourly", "daily"] as const) {
    const expected = Object.keys(sample()[`${key}_units`]).filter((k) => k !== "time");
    expect(params.get(key)?.split(",").sort()).toEqual(expected.sort());
  }
});

test("invalid coordinates never reach the network", async () => {
  const request = jest.spyOn(globalThis, "fetch");
  await expect(fetchForecast({ ...city, latitude: 91 })).rejects.toMatchObject({ kind: "invalid" });
  expect(request).not.toHaveBeenCalled();
});

test("maps city-local hour, including a real zero probability, without timezone conversion", async () => {
  const request = respond(sample());
  const result = await fetchForecast(city);
  expect(request).toHaveBeenCalledWith(forecastUrl(city), expect.objectContaining({ signal: expect.anything() }));
  expect(result.timezone).toBe("Asia/Almaty");
  expect(result.current).toEqual({
    time: "2026-12-31T19:15", temp: -15, code: 45, isDay: false, feelsLike: -19.8,
    humidity: 90, windSpeed: 2.09, precipitation: 0, precipitationProbability: 0,
  });
  expect(result.hourly).toHaveLength(7 * 24);
  expect(result.hourly[0].time).toBe("2026-12-31T00:00");
  expect(result.hourly[167].time).toBe("2027-01-06T23:00");
  expect(result.hourly[14]).toMatchObject({ temp: -10, code: 2, isDay: true, precipitationProbability: 70 });
  expect(result.hourly[0].feelsLike).toBeUndefined();
  expect(result.hourly[2].isDay).toBeUndefined();
  expect(result.daily).toHaveLength(7);
  expect(result.daily[6]).toEqual({
    time: "2027-01-06", temp: -10, min: -20, max: -10, code: 71,
    feelsLikeMin: -25, feelsLikeMax: -12, precipitationSum: 2,
    precipitationProbabilityMax: 100, windSpeedMax: 4,
  });
});

test("missing optional measurements leave a complete hour intact", async () => {
  const data = sample();
  data.hourly.precipitation_probability[20] = null;
  respond({
    ...data,
    current: { time: "2026-12-31T20:00", temperature_2m: 0, weather_code: 0, precipitation: null },
    daily: { ...data.daily, precipitation_sum: null },
  });
  const result = await fetchForecast(city);
  expect(result.current.precipitationProbability).toBeUndefined();
  expect(result.current.precipitation).toBeUndefined();
  expect(result.current.isDay).toBeUndefined();
  expect(result.daily[0].precipitationSum).toBeUndefined();
});

const data = sample();
test.each([
  { hourly: null }, { current: {} }, { daily: undefined }, { timezone: " " },
  { current_units: { ...units, wind_speed_10m: "km/h" } },
  { hourly_units: { ...data.hourly_units, temperature_2m: "°F" } },
  { daily_units: { ...data.daily_units, precipitation_sum: "inch" } },
  { current: { ...data.current, time: "2026-12-31T24:15" } },
  { current: { ...data.current, temperature_2m: null } },
  { current: { ...data.current, is_day: 2 } },
  { current: { ...data.current, relative_humidity_2m: 101 } },
  { current: { ...data.current, precipitation: -1 } },
  { hourly: { ...data.hourly, temperature_2m: [1] } },
  { hourly: { ...data.hourly, is_day: [1] } },
  { hourly: { ...data.hourly, precipitation_probability: hours.map((_, i) => i === 1 ? -1 : 0) } },
  { hourly: { ...data.hourly, weather_code: hours.map((_, i) => i === 1 ? null : 2) } },
  { daily: { ...data.daily, time: data.daily.time.slice(1) } },
  { daily: { ...data.daily, time: [...data.daily.time.slice(0, 6), "2027-01-07"] } },
  { daily: { ...data.daily, time: ["2026-12-32", ...data.daily.time.slice(1)] } },
  { daily: { ...data.daily, temperature_2m_min: week(10) } },
  { daily: { ...data.daily, apparent_temperature_max: week(-26) } },
])("rejects malformed forecast %#", async (patch) => {
  respond({ ...sample(), ...patch });
  await expect(fetchForecast(city)).rejects.toMatchObject({ kind: "invalid" });
});

test.each([
  { issue: "only three hours", time: [hours[18], hours[19], hours[43]] },
  { issue: "missing midnight", time: hours.slice(1) },
  { issue: "missing last hour", time: hours.slice(0, -1) },
  { issue: "gap", time: hours.filter((_, i) => i !== 35) },
  { issue: "duplicate hiding a gap", time: hours.map((t, i) => i === 35 ? hours[34] : t) },
  { issue: "missing day", time: hours.filter((t) => !t.startsWith(dates[3])) },
  { issue: "extra hour", time: [...hours, "2027-01-07T00:00"] },
])("rejects aligned columns with $issue", async ({ time }) => {
  respond({ ...sample(), hourly: hourly(time) });
  await expect(fetchForecast(city)).rejects.toMatchObject({ kind: "invalid" });
});

test.each(["2026-03-29", "2026-10-25"])("ISO keeps fixed offset across Berlin DST on %s", async (start) => {
  const data = sample();
  data.timezone = "Europe/Berlin";
  data.daily.time = dates.map((_, i) =>
    new Date(Date.parse(start) + i * 86400000).toISOString().slice(0, 10));
  data.current.time = start + "T02:15";
  data.hourly = hourly(hours.map((_, i) =>
    new Date(Date.parse(start) + i * 3600000).toISOString().slice(0, 16)));
  respond(data);
  const result = await fetchForecast(city);
  expect(result.hourly[2].time).toBe(start + "T02:00");
  expect(result.current.precipitationProbability).toBe(70);
});

test.each([400, 429, 500, 503])("reports HTTP %i without retrying", async (status) => {
  const request = respond({ error: true }, status);
  await expect(fetchForecast(city)).rejects.toMatchObject({ kind: "http", status });
  expect(request).toHaveBeenCalledTimes(1);
});

test("distinguishes bad JSON from network failure", async () => {
  jest.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response("{"))
    .mockRejectedValueOnce(new TypeError("offline"));
  await expect(fetchForecast(city)).rejects.toMatchObject({ kind: "json" });
  await expect(fetchForecast(city)).rejects.toMatchObject({ kind: "network" });
});

function stalledFetch() {
  jest.spyOn(globalThis, "fetch").mockImplementationOnce((_url, options) =>
    new Promise<Response>((_resolve, reject) => {
      options?.signal?.addEventListener("abort", () => reject(Error("aborted")));
    }),
  );
}
test("timeout aborts the underlying request", async () => {
  jest.useFakeTimers();
  stalledFetch();
  const pending = expect(fetchForecast(city)).rejects.toMatchObject({ kind: "timeout" });
  jest.advanceTimersByTime(14000);
  await pending;
});
test("caller cancellation is distinct from timeout", async () => {
  stalledFetch();
  const controller = new AbortController();
  const pending = fetchForecast(city, controller.signal);
  controller.abort();
  await expect(pending).rejects.toMatchObject({ kind: "cancelled" });
});

test("cancellation during body reading wins even when buffered text resolves", async () => {
  const controller = new AbortController();
  const response = new Response();
  jest.spyOn(response, "text").mockImplementationOnce(async () => {
    controller.abort();
    return JSON.stringify(sample());
  });
  jest.spyOn(globalThis, "fetch").mockResolvedValueOnce(response);
  await expect(fetchForecast(city, controller.signal)).rejects.toMatchObject({ kind: "cancelled" });
});

test("offline.load keeps a previous v1 snapshot after malformed data and HTTP failure", async () => {
  await db.clear();
  const request = respond(sample());
  const first = await load(city, true, fetchForecast);
  expect(first.source).toBe("api");
  expect(first.value?.data.current.temp).toBe(-15);
  request.mockResolvedValueOnce(new Response(JSON.stringify({ ...sample(), daily: {} })))
    .mockResolvedValueOnce(new Response(JSON.stringify({
      ...sample(), hourly: hourly(hours.filter((_, i) => i !== 35)),
    })))
    .mockResolvedValueOnce(new Response("busy", { status: 429 }));
  for (const online of [true, true, true, false]) {
    const report = await load(city, online, fetchForecast);
    expect(report.source).toBe("cache");
    expect(report.value).toEqual(first.value);
  }
  expect(request).toHaveBeenCalledTimes(4);
  expect(await forecast(city).read()).toEqual(first.value);
});
