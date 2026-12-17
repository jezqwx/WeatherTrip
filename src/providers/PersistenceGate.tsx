import { useSyncExternalStore, type PropsWithChildren } from "react";
import { ActivityIndicator, Alert, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useAppSelector } from "../store/hooks";
import { selectSettings } from "../store/selectors";
import { Mode, Glass, Label, Tap } from "../components/qa/Glass";
import { persistenceSession } from "../store/store";
import { colors, radius, spacing, typography } from "../theme";

type Props = PropsWithChildren<{ session?: typeof persistenceSession }>;

export function PersistenceGate({ children, session = persistenceSession }: Props) {
  const { theme } = useAppSelector(selectSettings);
  const status = useSyncExternalStore(session.subscribe, session.getSnapshot);
  const { t } = useTranslation();

  function confirmRestore() {
    Alert.alert(t("persistence.confirm"), t("persistence.warning"), [
      { text: t("persistence.cancel"), style: "cancel" },
      { text: t("persistence.restore"), onPress: () => void session.restoreBackup() },
    ]);
  }

  if (status === "loading" || status === "readError" || status === "recoveryError") {
    return (
      <SafeAreaView style={styles.root}>
        <ScrollView contentContainerStyle={styles.center}>
          <Glass style={styles.panel}>
            {status === "loading" && <ActivityIndicator color={colors.primary} />}
            <Label style={styles.message}>{t(`persistence.${status}`)}</Label>
            {status !== "loading" && (
              <>
                <Tap label={t("persistence.retryRead")} onPress={() => void session.retryRead()}>
                  <Label style={styles.action}>{t("persistence.retryRead")}</Label>
                </Tap>
                <Tap label={t("persistence.restore")} onPress={confirmRestore}>
                  <Label style={styles.message}>{t("persistence.restore")}</Label>
                </Tap>
              </>
            )}
          </Glass>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // Keep navigation mounted on write errors so drafts and pending edits survive.
  return (
    <Mode.Provider value={theme === "dark"}>
    <View style={styles.root}>
      {children}
      {status === "writeError" && (
        <SafeAreaView edges={["bottom", "left", "right"]} style={[styles.banner, theme === "light" && { backgroundColor: colors.white }]}>
          <Label style={styles.message}>{t("persistence.writeError")}</Label>
          <Tap label={t("persistence.retryWrite")} onPress={session.retryWrite}>
            <Label style={[styles.action, theme === "light" && { color: colors.primaryDark }]}>{t("persistence.retryWrite")}</Label>
          </Tap>
        </SafeAreaView>
      )}
    </View>
    </Mode.Provider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  center: { flexGrow: 1, justifyContent: "center", padding: spacing.screenHorizontal },
  panel: { backgroundColor: colors.surface, borderRadius: radius.card, gap: spacing.md },
  banner: { backgroundColor: colors.surface, padding: spacing.sm },
  message: { textAlign: "center", fontFamily: typography.fonts.regular, fontSize: typography.sizes.body },
  action: { textAlign: "center", fontFamily: typography.fonts.semiBold, color: colors.primaryLight },
});
