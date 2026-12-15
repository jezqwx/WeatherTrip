import { City, Reading } from "../../types/local";
export type Units = "C" | "F";
export function degrees(n: number, unit: Units) {
  return Math.round(unit === "C" ? n : n * 1.8 + 32) + "°";
}
export function cityTitle(city: City) {
  return /^-?\d+\.\d+,\s*-?\d+\.\d+$/.test(city.name)
    ? "Моя геопозиция"
    : city.name.split(",")[0];
}

const weekdays = ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"];
export function dayTitle(date: string, localToday: string) {
  const day = Date.parse(date.slice(0, 10));
  const offset = (day - Date.parse(localToday.slice(0, 10))) / 86400000;
  if (offset === 0) return "Сегодня";
  if (offset === 1) return "Завтра";
  return weekdays[new Date(day).getUTCDay()];
}
// Open-Meteo supplies local wall time without an offset. Advance it from the
// observation, so a cached forecast does not call yesterday "Сегодня".
export function cityClock(current: Reading, updated: number, now: number) {
  const start = Date.parse(
    current.time.slice(0, 10) +
      "T" +
      (current.time.slice(11, 16) || "00:00") +
      "Z",
  );
  return new Date(start + Math.max(0, now - updated))
    .toISOString()
    .slice(0, 16);
}
export function timeLabel(timestamp: number) {
  const d = new Date(timestamp);
  return [d.getHours(), d.getMinutes()]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
}
export function shortDate(iso: string) {
  const months = [
    "янв",
    "фев",
    "мар",
    "апр",
    "мая",
    "июн",
    "июл",
    "авг",
    "сен",
    "окт",
    "ноя",
    "дек",
  ];
  return Number(iso.slice(8, 10)) + " " + months[Number(iso.slice(5, 7)) - 1];
}
export function rangeBar(min: number, max: number, low: number, high: number) {
  if (high <= low) return { start: 0.45, size: 0.1 };
  const size = Math.max(0.055, (max - min) / (high - low));
  return { start: Math.min(1 - size, (min - low) / (high - low)), size };
}
export function condition(code: number) {
  switch (code) {
    case 0:
      return "Ясно";
    case 1:
      return "Малооблачно";
    case 2:
      return "Переменная облачность";
    case 3:
      return "Пасмурно";
    case 45:
    case 48:
      return "Туман";
    case 51:
    case 53:
    case 55:
      return "Морось";
    case 56:
    case 57:
      return "Ледяная морось";
    case 61:
      return "Небольшой дождь";
    case 63:
      return "Дождь";
    case 65:
      return "Сильный дождь";
    case 66:
    case 67:
      return "Ледяной дождь";
    case 71:
      return "Небольшой снег";
    case 73:
      return "Снег";
    case 75:
      return "Сильный снег";
    case 77:
      return "Снежные зёрна";
    case 80:
    case 81:
    case 82:
      return "Ливень";
    case 85:
    case 86:
      return "Снегопад";
    case 95:
      return "Гроза";
    case 96:
    case 99:
      return "Гроза с градом";
    default:
      return "Нет описания";
  }
}
export function sky(code?: number) {
  if (code === undefined) return "ambient";
  if (code >= 95) return "storm";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if (code >= 51) return "rain";
  if (code >= 3) return "cloud";
  return "clear";
}
