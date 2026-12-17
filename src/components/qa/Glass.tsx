import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  Animated,
  Pressable,
  Text,
  View,
  StyleSheet,
  TextInput,
  type TextInputProps,
  type ViewStyle,
  type StyleProp,
  type TextStyle,
  type AccessibilityRole,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { type LucideIcon } from "lucide-react-native";
import Svg, {
  Defs,
  RadialGradient,
  Stop,
  Rect,
  Path,
  Circle,
} from "react-native-svg";
import { MoodContext, moods } from "../../theme/weatherMood";
import { sky } from "./forecast";

// The standalone QA entry does not load the production fonts.
export const AppFonts = createContext<{ regular: string; semiBold: string } | null>(null);
export const Mode = createContext(true);
export const accent = "#FF6D29";
export function useTone() {
  const dark = useContext(Mode);
  const fonts = useContext(AppFonts);
  const mood = useContext(MoodContext);
  const palette = moods[mood ?? "ambient"];
  return {
    mood, palette,
    active: dark ? palette.primary : palette.deep,
    onActive: dark ? "#161316" : "#FFFFFF",
    dark,
    fonts,
    ink: dark ? "#FFFFFF" : "#251914",
    sub: dark ? "#D4C9C4" : "#655044",
    muted: dark ? "#BABABA" : "#705D55",
    accent: dark ? palette.bright : palette.deep,
    line: dark ? "#FFFFFF20" : "#45302722",
    glass: dark ? (mood ? "rgba(36,33,36,0.76)" : "rgba(42,35,36,0.64)") : "rgba(255,255,255,0.7)",
    well: dark ? "#FFFFFF10" : "#4530270C",
    canvas: dark ? "#161316" : "#FAF2EB",
  };
}
export const row: ViewStyle = {
  flexDirection: "row",
  alignItems: "center",
  gap: 10,
};
export const fill: ViewStyle = { flex: 1, minWidth: 0 };
export function Label({
  children,
  style,
  soft = false,
  lines,
}: {
  children: ReactNode;
  style?: StyleProp<TextStyle>;
  soft?: boolean;
  lines?: number;
}) {
  const t = useTone();
  return (
    <Text
      numberOfLines={lines}
      adjustsFontSizeToFit={lines === 1}
      minimumFontScale={0.75}
      style={[{ fontSize: 15, color: soft ? t.sub : t.ink, fontFamily: t.fonts?.regular }, style,
        t.fonts && StyleSheet.flatten(style)?.fontWeight === "600" &&
          { fontFamily: t.fonts.semiBold, fontWeight: "normal" }]}
    >
      {children}
    </Text>
  );
}
export function Glass({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const t = useTone();
  return (
    <View
      style={[
        {
          borderRadius: 25,
          overflow: "hidden",
          borderWidth: 1,
          borderColor: t.line,
          backgroundColor: t.glass,
          padding: 16,
        },
        style,
      ]}
    >
      <LinearGradient
        pointerEvents="none"
        colors={
          t.dark ? ["#FFFFFF0D", "#FFFFFF02"] : ["#FFFFFF44", "#FFF0E733"]
        }
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      {children}
    </View>
  );
}
export function Fade({
  children,
  style,
  duration = 270,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  duration?: number;
}) {
  const [opacity] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const anim = Animated.timing(opacity, {
      toValue: 1,
      duration,
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [opacity, duration]);
  return (
    <Animated.View
      style={[
        style,
        {
          opacity,
          transform: [
            {
              translateY: opacity.interpolate({
                inputRange: [0, 1],
                outputRange: [6, 0],
              }),
            },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}
export function Tap({
  children,
  onPress,
  label,
  style,
  role = "button",
  selected,
  checked,
}: {
  children: ReactNode;
  onPress: () => void;
  label: string;
  style?: StyleProp<ViewStyle>;
  role?: AccessibilityRole;
  selected?: boolean;
  checked?: boolean;
}) {
  const [scale] = useState(() => new Animated.Value(1));
  const move = (toValue: number) =>
    Animated.spring(scale, {
      toValue,
      speed: 35,
      bounciness: 3,
      useNativeDriver: true,
    }).start();
  return (
    <Animated.View style={[style, { transform: [{ scale }] }]}>
      <Pressable
        accessibilityLabel={label}
        accessibilityRole={role}
        accessibilityState={{ selected, checked }}
        onPressIn={() => move(0.94)}
        onPressOut={() => move(1)}
        onPress={onPress}
        style={{ minHeight: 44, justifyContent: "center" }}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}
export function IconButton({
  icon: Icon,
  label,
  onPress,
  on = false,
  bare = false,
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  on?: boolean;
  bare?: boolean;
}) {
  const t = useTone();
  return (
    <Tap label={label} onPress={onPress}>
      <View
        style={{
          width: 44,
          height: 44,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 22,
          backgroundColor: bare ? "transparent" : t.well,
          borderWidth: bare ? 0 : 1,
          borderColor: t.line,
        }}
      >
        <Icon
          color={on ? t.accent : t.ink}
          size={21}
          strokeWidth={1.75}
          fill={on ? t.accent : "none"}
        />
      </View>
    </Tap>
  );
}
export function Action({
  label,
  icon: Icon,
  onPress,
  compact = false,
}: {
  label: string;
  icon: LucideIcon;
  onPress: () => void;
  compact?: boolean;
}) {
  const { fonts, palette } = useTone();
  return (
    <Tap
      label={label}
      onPress={onPress}
      style={{
        shadowColor: palette.primary,
        shadowOpacity: 0.24,
        shadowRadius: 13,
        shadowOffset: { width: 0, height: 5 },
      }}
    >
      <LinearGradient
        colors={[palette.glow, palette.primary]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={{
          ...row,
          justifyContent: "center",
          borderRadius: compact ? 22 : 18,
          minHeight: compact ? 44 : 50,
          paddingHorizontal: compact ? 12 : 18,
        }}
      >
        <Icon color="#161316" size={20} strokeWidth={2.1} />
        {!compact && (
          <Text
            style={{
              fontFamily: fonts?.semiBold,
              fontWeight: fonts ? "normal" : "600",
              fontSize: 16,
              color: "#161316",
              flexShrink: 1,
            }}
          >
            {label}
          </Text>
        )}
      </LinearGradient>
    </Tap>
  );
}
export function Field({ title, reserveEnd, ...props }: TextInputProps & { title: string; reserveEnd?: boolean }) {
  const t = useTone();
  return (
    <View style={{ gap: 7 }}>
      <Label soft style={{ fontSize: 13 }}>
        {title}
      </Label>
      <TextInput
        accessibilityLabel={title}
        placeholderTextColor={t.muted}
        selectionColor={t.active}
        keyboardAppearance={t.dark ? "dark" : "light"}
        {...props}
        style={{
          color: t.ink,
          fontFamily: t.fonts?.regular,
          backgroundColor: t.well,
          borderRadius: 15,
          fontSize: 16,
          minHeight: 48,
          paddingHorizontal: 13,
          paddingRight: reserveEnd ? 42 : 13,
          paddingVertical: 11,
          borderColor: t.line,
          borderWidth: 1,
        }}
      />
    </View>
  );
}
export function Section({
  title,
  icon: Icon,
  action,
}: {
  title: string;
  icon: LucideIcon;
  action?: ReactNode;
}) {
  const t = useTone();
  return (
    <View style={row}>
      <Icon color={t.accent} size={17} strokeWidth={1.85} />
      <Label style={[fill, { fontWeight: "600", fontSize: 15 }]}>{title}</Label>
      {action}
    </View>
  );
}

const hues = {
  ambient: ["#FF6D29", "#FFAE52"],
  clear: ["#FF681F", "#FFA622"],
  cloud: ["#FF642B", "#9286BD"],
  snow: ["#879FFF", "#F09553"],
  rain: ["#5269DC", "#66B5C4"],
  storm: ["#884BC1", "#E86530"],
};
function SkyLayer({ kind }: { kind: keyof typeof hues }) {
  const t = useTone();
  const [primary, secondary] = t.mood ? [t.palette.primary, t.palette.glow] : hues[kind];
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 400 850"
      preserveAspectRatio="none"
    >
      <Defs>
        {[primary, secondary, t.palette.primary].map((c, i) => (
          <RadialGradient key={i} id={"mist" + i} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={c} stopOpacity={t.dark ? 0.82 : 0.65} />
            <Stop
              offset="40%"
              stopColor={c}
              stopOpacity={t.dark ? 0.41 : 0.34}
            />
            <Stop offset="1" stopColor={c} stopOpacity="0" />
          </RadialGradient>
        ))}
      </Defs>
      <Rect x="-254" y="-49" width="490" height="430" fill="url(#mist0)" />
      <Rect
        x="137"
        y="-107"
        width="522"
        height="582"
        fill="url(#mist1)"
        opacity="0.80"
      />
      <Rect
        x="-54"
        y="128"
        width="560"
        height="330"
        fill="url(#mist2)"
        opacity={kind === "ambient" || kind === "clear" ? 0.61 : 0.38}
      />
      <Rect
        x="13"
        y="542"
        width="588"
        height="532"
        fill="url(#mist2)"
        opacity="0.25"
      />
      <Rect
        x="-69"
        y="126"
        width="176"
        height="198"
        opacity={t.dark ? 0.75 : 0.35}
        fill="url(#mist2)"
      />
      <Rect
        x="243"
        y="92"
        width="245"
        height="234"
        opacity={t.dark ? 0.6 : 0.27}
        fill="url(#mist1)"
      />
      {Array.from({ length: 6 }, (_, i) => (
        <Path
          key={i}
          d={
            "M -15 " +
            (165 + i * 9) +
            " Q 220 " +
            (385 + i * 3) +
            " 423 " +
            (110 + i * 13)
          }
          fill="none"
          stroke={t.mood ? t.accent : t.dark ? "#FFE3C6" : "#A94F25"}
          strokeOpacity={0.18 - i * 0.022}
          strokeWidth="0.7"
        />
      ))}
      {[
        [42, 128, 1.5],
        [66, 214, 2],
        [311, 116, 1.3],
        [361, 165, 2.1],
        [284, 266, 1],
        [98, 90, 1],
      ].map(([x, y, r]) => (
        <Circle
          key={x}
          cx={x}
          cy={y}
          r={r}
          fill={t.mood ? t.accent : t.dark ? "#FFF1D6" : "#C65020"}
          opacity="0.76"
        />
      ))}
    </Svg>
  );
}
export function Atmosphere({ code }: { code?: number }) {
  const t = useTone();
  const kind = sky(code);
  const [base, setBase] = useState<keyof typeof hues>(kind);
  const [opacity] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (kind === base) {
      opacity.setValue(1);
      return;
    }
    opacity.setValue(0);
    const transition = Animated.timing(opacity, {
      toValue: 1,
      duration: 640,
      useNativeDriver: true,
    });
    transition.start(({ finished }) => {
      if (finished) setBase(kind);
    });
    return () => transition.stop();
  }, [kind, base, opacity]);
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { backgroundColor: t.canvas }]}
    >
      {base !== kind && <SkyLayer kind={base} />}
      <Animated.View style={[StyleSheet.absoluteFill, { opacity }]}>
        <SkyLayer kind={kind} />
      </Animated.View>
    </View>
  );
}
