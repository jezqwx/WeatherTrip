import * as gps from "expo-location";
import { Linking } from "react-native";
import { last } from "./storage";
import { city, City } from "../types/local";
export const permission = () => gps.getForegroundPermissionsAsync();
export const settings = () => Linking.openSettings();
export async function timed<T>(work: Promise<T>, ms = 15000) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(Error("timeout")), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
type Result =
  | { status: "ok"; place: City; saved: boolean }
  | { status: "denied" | "blocked" | "disabled" | "timeout" | "unavailable" };
export async function locate(request = true): Promise<Result> {
  try {
    if (!(await timed(gps.hasServicesEnabledAsync(), 5000)))
      return { status: "disabled" };
    let p = await timed(permission(), 5000);
    if (!p.granted && p.canAskAgain && request)
      p = await gps.requestForegroundPermissionsAsync();
    if (!p.granted) return { status: p.canAskAgain ? "denied" : "blocked" };
    if (!(await timed(gps.hasServicesEnabledAsync(), 5000)))
      return { status: "disabled" };
    const {
      coords: { latitude, longitude },
    } = await timed(
      gps.getCurrentPositionAsync({ accuracy: gps.Accuracy.Balanced }),
    );
    if (!city({ latitude, longitude, name: "GPS" }))
      return { status: "unavailable" };
    const address = await timed(
      gps.reverseGeocodeAsync({ latitude, longitude }),
      5000,
    ).catch(() => []);
    const name =
      address[0]?.city?.trim() ||
      address[0]?.subregion?.trim() ||
      [latitude.toFixed(3), longitude.toFixed(3)].join(", ");
    const place = { latitude, longitude, name };
    const saved = await last.write(place).then(
      () => true,
      () => false,
    );
    return { status: "ok", place, saved };
  } catch (e) {
    return {
      status:
        e instanceof Error && e.message === "timeout"
          ? "timeout"
          : "unavailable",
    };
  }
}
