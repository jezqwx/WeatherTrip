import { WeatherEffect } from "../weather/WeatherMotion";
import type { ReactNode } from "react";
import { Alert, KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowLeft, Check, CloudSun } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Atmosphere, Fade, IconButton, Label, Tap, fill, row, useTone } from "../qa/Glass";
import { colors, radius, spacing, typography } from "../../theme";

export const stack = { gap: spacing.sm };
export function Page({ title, back, children, list }: {
  list?: (header: ReactNode, bottom: number) => ReactNode;
  title: string; back?: () => void; children: ReactNode;
}) {
  const { t } = useTranslation();
  const tone = useTone();
  const insets = useSafeAreaInsets();
  const header = <>
      <View style={[row, { minHeight: 44 }]}>
        {back ? <IconButton bare icon={ArrowLeft} label={t("common.back")} onPress={back}/>
          : <CloudSun size={26} color={tone.ink} strokeWidth={1.7}/>}
        <Label style={{ fontFamily: typography.fonts.semiBold, fontSize: 20, letterSpacing: -0.8 }}>WeatherTrip</Label>
      </View>
      <Fade style={{ gap: spacing.md, marginTop: spacing.xl }}>
        <Label style={{ fontFamily: typography.fonts.semiBold, fontSize: typography.sizes.heading,
          letterSpacing: -1 }}>{title}</Label>
        {children}
      </Fade>
  </>;
  return <KeyboardAvoidingView style={{ flex: 1, backgroundColor: tone.dark ? colors.background : tone.canvas }}
    behavior={Platform.OS === "ios" ? "padding" : undefined}>
    <View pointerEvents="none" style={{ position: "absolute", width: "100%", height: "100%", opacity: 0.45 }}>
      <Atmosphere />
    </View>
    <WeatherEffect/>
    {list ? <View style={{ flex: 1, paddingHorizontal: spacing.lg, paddingTop: insets.top + spacing.sm }}>
      {list(header, spacing.xxl + insets.bottom)}
    </View> : <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingTop: insets.top + spacing.sm,
        paddingBottom: spacing.xxl + insets.bottom }}>
      {header}
    </ScrollView>}
  </KeyboardAvoidingView>;
}

export function Option({ title, selected, press }: {
  title: string; selected: boolean; press: () => void;
}) {
  const tone = useTone();
  return <Tap label={title} selected={selected} onPress={press}>
    <View style={[row, { padding: spacing.md, borderRadius: radius.lg, borderWidth: 1,
      backgroundColor: selected ? tone.active + "18" : tone.well,
      borderColor: selected ? tone.active : tone.line }]}>
      <Label style={[fill, { fontFamily: typography.fonts.medium }]}>{title}</Label>
      <View style={{ borderRadius: radius.full, width: 22, height: 22, borderWidth: 1,
        alignItems: "center", justifyContent: "center", borderColor: selected ? tone.active : tone.muted,
        backgroundColor: selected ? tone.active : colors.transparent }}>
        {selected && <Check size={14} color={tone.onActive}/>}
      </View>
    </View>
  </Tap>;
}

export function useConfirm() {
  const { t } = useTranslation();
  return (title: string, accept: () => void, destructive = true) =>
    Alert.alert(title, undefined, [
      { text: t("persistence.cancel"), style: "cancel" },
      { text: t(destructive ? "ui.delete" : "ui.apply"), onPress: accept,
        style: destructive ? "destructive" : "default" },
    ]);
}
