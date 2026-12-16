import { city, dateOnly, isTripType, type Trip } from "../types/local";

export function tripDuration(start: string, end: string) {
  if (!dateOnly(start) || !dateOnly(end) || end < start) throw Error("Invalid trip dates");
  // ISO date-only parsing uses UTC midnight, independent of daylight saving.
  return (Date.parse(end) - Date.parse(start)) / 86400000 + 1;
}

export class TripTypeError extends Error {
  readonly field = "parameters.tripType";

  constructor(readonly code: "TRIP_TYPE_REQUIRED" | "TRIP_TYPE_INVALID") {
    super(code);
    this.name = "TripTypeError";
  }
}

export function tripDetails(trip: Trip) {
  if (!city(trip.city)) throw Error("Invalid destination");
  const tripType = trip.parameters.tripType;
  if (!tripType?.trim()) throw new TripTypeError("TRIP_TYPE_REQUIRED");
  if (!isTripType(tripType)) throw new TripTypeError("TRIP_TYPE_INVALID");
  return { tripType, durationDays: tripDuration(trip.start, trip.end) };
}
