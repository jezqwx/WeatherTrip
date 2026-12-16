import { dateOnly, type DailyReading, type Trip } from "../../types/local";
import { tripDetails } from "../../utils/tripDates";
import { stale, type Report } from "../offline";
import { cityId } from "../storage";

export function analyzeTrip(trip: Trip, report: Report, now: number) {
  const details = tripDetails(trip);
  const value = report.value && cityId(report.value.city) === cityId(trip.city)
    ? report.value : null;
  // Legacy cache entries may repeat a date. Count only distinct covered days.
  const byDate = new Map<string, DailyReading>();
  for (const day of value?.data.daily ?? []) {
    const date = day.time.slice(0, 10);
    if (!dateOnly(date) || date < trip.start || date > trip.end) continue;
    byDate.set(date, { ...day, time: date });
  }
  const days = [...byDate.values()].sort((a, b) => a.time.localeCompare(b.time));
  const coverage = days.length === 0 ? "unavailable"
    : days.length === details.durationDays ? "full" : "partial";
  const isStale = value !== null && stale(value.updated, now);
  const warnings: string[] = [];
  if (coverage !== "full") warnings.push("packing.coverage." + coverage);
  if (isStale) warnings.push("packing.coverage.stale");
  return {
    ...details, days, coverage, coveredDays: days.length, isStale, warnings,
    source: value ? report.source : "empty", updated: value?.updated,
  } as const;
}

export type TripAnalysis = ReturnType<typeof analyzeTrip>;
