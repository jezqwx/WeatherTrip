import { createContext, memo, useContext, useEffect, useState, type PropsWithChildren } from "react";
import { AccessibilityInfo, Animated, Easing, StyleSheet, useWindowDimensions } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import type { Mood, Visual } from "../../theme/weatherMood";
import { useTone } from "../qa/Glass";

type Pulse = { key: string; city: string; visual: Visual; mood: Mood; progress: Animated.Value };
const Motion = createContext<Pulse | null>(null);

export const ReducedMotion = createContext<boolean | undefined>(undefined);
export function usePaletteOpacity() {
  const pulse = useContext(Motion);
  return pulse ? pulse.progress.interpolate({ inputRange: [0, 0.19, 1], outputRange: [0.54, 1, 1] }) : 1;
}

// One timeline per weather change. Screens only display the current frame.
export function WeatherMotion({ city, mood, visual = mood, refreshing, children }: PropsWithChildren<{
  city: string; mood: Mood; visual?: Visual; refreshing?: boolean;
}>) {
  const [reduced, setReduced] = useState<boolean>();
  const [finished, complete] = useState<Pulse | null>(null);
  const [pulse, setPulse] = useState<Pulse | null>(null);
  const key = city && mood !== "ambient" ? city + "/" + visual : "";
  // A temporary cache read must neither start a new pulse nor forget the last one.
  if (key && !refreshing && reduced === false) {
    if (pulse?.key !== key) setPulse({ key, city, mood, visual, progress: new Animated.Value(0) });
  } else if (pulse && (reduced || !key || pulse.city !== city)) {
    setPulse(null);
  }

  useEffect(() => {
    let current = true;
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", value => {
      current = false;
      setReduced(value);
    });
    void AccessibilityInfo.isReduceMotionEnabled().then(
      value => { if (current) setReduced(value); },
      () => { if (current) setReduced(true); },
    );
    return () => { current = false; subscription.remove(); };
  }, []);

  useEffect(() => {
    if (!pulse) return;
    let active = true;
    const animation = Animated.timing(pulse.progress, {
      toValue: 1, duration: 2600, easing: Easing.linear, useNativeDriver: true,
    });
    // Start only after native views and interpolations have been committed.
    const frame = requestAnimationFrame(() => {
      if (active) animation.start(() => { if (active) complete(pulse); });
    });
    return () => {
      active = false;
      cancelAnimationFrame(frame);
      animation.stop();
    };
  }, [pulse]);

  return <ReducedMotion.Provider value={reduced}>
    <Motion.Provider value={pulse !== finished && pulse?.key === key ? pulse : null}>{children}</Motion.Provider>
  </ReducedMotion.Provider>;
}

export function WeatherEffect({ preview = false }: { preview?: boolean }) {
  const pulse = useContext(Motion);
  if (!pulse) return null;
  return preview ? <Field key={pulse.key} pulse={pulse}/> : <FocusedEffect key={pulse.key} pulse={pulse}/>;
}

function FocusedEffect({ pulse }: { pulse: Pulse }) {
  const visible = useIsFocused();
  return visible ? <Field pulse={pulse}/> : null;
}

// Stable, independent phases and depths. No random draws or JS updates per frame.
function noise(index: number, channel: number) {
  const n = Math.sin((index + 1) * 78.233 + channel * 31.417) * 43758.5453;
  return n - Math.floor(n);
}

export function fallPath(phase: number, distance: number, height: number) {
  const inputRange = [0], outputRange = [phase * height];
  for (let i = 1; i < distance + phase; i++) {
    const crossing = (i - phase) / distance;
    inputRange.push(crossing, Math.min(crossing + 0.00001, (crossing + 1) / 2));
    outputRange.push(height, 0);
  }
  inputRange.push(1);
  outputRange.push((phase + distance - Math.ceil(phase + distance) + 1) * height);
  return { inputRange, outputRange };
}

const Field = memo(function Field({ pulse }: { pulse: Pulse }) {
  const { width, height } = useWindowDimensions();
  const { dark, palette } = useTone();
  const { mood, progress, visual } = pulse;
  const snow = mood === "snow", stars = mood === "night";
  const drizzle = visual === "drizzle";
  const wet = mood === "rain" || mood === "storm";
  const opacity = progress.interpolate({ inputRange: [0, 0.17, 0.66, 1], outputRange: [0, 1, 1, 0] });
  const count = stars ? 52 : snow ? 76 : drizzle ? 90 : wet ? 108 : 0;
  const light = dark ? "#EFF8FF" : palette.deep;
  return <Animated.View testID={"effect-" + visual} pointerEvents="none" accessible={false}
    style={[StyleSheet.absoluteFill, { overflow: "hidden", opacity }]}>
    {Array.from({ length: count }, (_, i) => {
      const depth = noise(i, 1);
      const length = drizzle ? 3 + depth * 8 : wet ? 12 + depth * 25 : 1.6 + depth * (stars ? 2 : 5);
      const alpha = (0.28 + depth * 0.42) * (dark ? 1 : 0.84);
      const phase = noise(i, 2);
      const drift = (noise(i, 3) - 0.5) * 18;
      const angle = 0.09 + noise(i, 4) * 0.08;
      const speed = (drizzle ? 0.6 + depth : wet ? 1.6 + 2.15 * depth : 0.12 + depth * 0.32) + noise(i, 5) * 0.09;
      const path = fallPath(phase, speed, height + 80);
      const sway = [0, 1, 2, 3, 4].map(j => drift * j * 0.6 + Math.sin(phase * 6.28 + j * 1.4) * (6 + depth * 10));
      return <Animated.View key={i} style={{
        position: "absolute", left: noise(i, 6) * (width + 72) - 36,
        top: stars ? phase * height * 0.8 : -40,
        width: wet ? (drizzle ? 0.85 : 1.1) + depth * 0.98 : length, height: length, borderRadius: length,
        backgroundColor: light,
        ...(snow && i % 4 === 0 && { shadowColor: light, shadowOpacity: 0.85, shadowRadius: 4,
          shadowOffset: { width: 0, height: 0 } }),
        opacity: stars ? progress.interpolate({ inputRange: [0, 0.18 + phase * 0.45, 0.93, 1],
          outputRange: [0.06, alpha + 0.28, 0.12, 0] }) : alpha,
        transform: stars ? [] : [
          { translateY: progress.interpolate(path) },
          { translateX: wet ? progress.interpolate({ inputRange: path.inputRange,
            outputRange: path.outputRange.map(y => (height * 0.5 - y) * angle) })
            : progress.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: sway }) },
          { rotate: wet ? angle + "rad" : "0rad" },
        ],
      }}/>;
    })}
    {mood !== "rain" && mood !== "snow" && (mood === "fog" ? [0, 1, 2, 3] : [0, 1]).map(i => {
      const sun = mood === "clear" || (visual === "partly" && !i);
      const moon = stars || (visual === "partlyNight" && !i);
      const fog = mood === "fog";
      const haze = !sun && !moon && (mood === "cloud" || fog);
      const id = "bloom" + i;
      const tint = sun ? (i ? "#FFBE54" : "#FFF5BF") : moon ? (dark ? "#D5E3FF" : "#8593DC")
        : haze ? (dark ? "#EDF5FF" : palette.deep) : (dark ? "#E5DBFF" : "#8367BD");
      const spread = fog ? 1.9 : haze ? 1.32 : moon ? 0.8 : 1.22;
      return <Animated.View key={id} style={{ position: "absolute", width: width * spread,
        height: haze ? height * (fog ? 0.21 : 0.44) : width * spread,
        left: width * ((i % 2 ? 0.68 : 0.33) - spread / 2),
        top: haze ? height * (fog ? i * 0.16 : i * 0.23 - 0.09) : height * 0.23 - width * spread / 2,
        opacity: progress.interpolate({ inputRange: [0, 0.32, 0.55, 0.78, 1],
          outputRange: mood === "storm" ? [0, 0.12, 0.66, 0.09, 0] : haze
            ? [0, 0.47, 0.54, 0.38, 0] : [0, 0.67, 0.56, 0.38, 0] }),
        transform: [
          { translateX: progress.interpolate({ inputRange: [0, 1],
            outputRange: haze ? (i % 2 ? [100, -104] : [-120, 90]) : [-38, 54] }) },
          { scale: progress.interpolate({ inputRange: [0, 1], outputRange: haze ? [1, 1.2] : [0.58, 1.55] }) },
        ] }}>
        <Svg width="100%" height="100%">
          <Defs><RadialGradient id={id} cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor={tint}/><Stop offset="1" stopColor={tint} stopOpacity={0}/>
          </RadialGradient></Defs>
          <Rect width="100%" height="100%" fill={"url(#" + id + ")"}/>
        </Svg>
      </Animated.View>;
    })}
  </Animated.View>;
});
