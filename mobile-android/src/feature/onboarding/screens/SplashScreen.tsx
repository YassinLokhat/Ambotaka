import { useEffect, useState } from "react";
import { Image, Pressable, View, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { AppButton, AppText, ButtonLabel } from "@/src/core/ui";
import { useTheme, typography } from "@/src/core/theme";
import { hasCompletedOnboarding } from "@/src/feature/onboarding/onboardingState";

export default function SplashScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const initialize = async () => {
      setLoadError(null);
      try {
        const completed = await hasCompletedOnboarding();
        if (active) {
          timer = setTimeout(() => {
            router.replace(completed ? "/(tabs)/map" : "/(onboarding)/discovery/0");
          }, 1800);
        }
      } catch (cause) {
        if (active) {
          setLoadError(cause instanceof Error
            ? cause.message
            : "L’état de configuration de l’application n’a pas pu être chargé.");
        }
      }
    };
    void initialize();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [retry, router]);

  return (
    <View style={[styles.root, { backgroundColor: colors.splash }]}>
      <Image
        accessibilityLabel="Logo officiel Ambotaka"
        source={require("../../../../assets/branding/ambotaka-logo.png")}
        style={styles.logo}
      />
      <AppText style={[styles.name, { color: colors.nightText }]}>Ambotaka</AppText>
      <AppText style={[styles.subtitle, { color: colors.splashMuted }]}>Votre copilote à Antananarivo</AppText>
      {loadError ? (
        <View style={styles.error}>
          <AppText style={[styles.loading, { color: colors.splashMuted }]}>Démarrage impossible</AppText>
          <AppText style={[styles.errorMessage, { color: colors.nightText }]}>{loadError}</AppText>
          <AppButton onPress={() => setRetry((count) => count + 1)}>
            <ButtonLabel>Réessayer</ButtonLabel>
          </AppButton>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Continuer vers l’onboarding sans charger la configuration"
            onPress={() => router.replace("/(onboarding)/discovery/0")}
          >
            <AppText style={[styles.continue, { color: colors.splashMuted }]}>Continuer</AppText>
          </Pressable>
        </View>
      ) : (
        <>
          <View style={[styles.progress, { backgroundColor: colors.splashTrack }]}>
            <View style={[styles.progressFill, { backgroundColor: colors.splashProgress }]} />
          </View>
          <AppText style={[styles.loading, { color: colors.splashMuted }]}>Chargement…</AppText>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: "center", flex: 1, justifyContent: "center", padding: 24 },
  logo: { borderRadius: 24, height: 144, width: 144 },
  name: { fontFamily: typography.display, fontSize: 40, lineHeight: 48, marginTop: 16 },
  subtitle: { fontFamily: typography.medium, fontSize: 14, marginTop: 4 },
  progress: { borderRadius: 4, height: 4, marginTop: 56, overflow: "hidden", width: 104 },
  progressFill: { borderRadius: 4, height: 4, width: 42 },
  loading: { fontFamily: typography.medium, fontSize: 12, marginTop: 12 },
  error: { alignItems: "center", gap: 12, marginTop: 32, width: "100%" },
  errorMessage: { fontFamily: typography.body, fontSize: 12, textAlign: "center" },
  continue: { fontFamily: typography.medium, fontSize: 13, padding: 8 },
});
