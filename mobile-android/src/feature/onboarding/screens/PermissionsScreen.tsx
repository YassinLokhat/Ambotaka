import { useEffect, useState } from "react";
import { Alert, Linking, Pressable, StyleSheet, Switch, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { IconMapPin, IconShieldCheck } from "@tabler/icons-react-native";
import { ApiError, api } from "@/src/core/api";
import { AppBanner, AppButton, AppCard, AppScreen, AppText, ButtonLabel } from "@/src/core/ui";
import { spacing, typography, useTheme } from "@/src/core/theme";
import { requestForegroundLocation } from "@/src/core/location/foregroundLocation";
import { STATISTICS_POLICY_VERSION } from "@/src/feature/privacy/constants";
import { markOnboardingComplete } from "@/src/feature/onboarding/onboardingState";

export default function PermissionsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ demo?: string }>();
  const denied = params.demo === "denied";
  const [statistics, setStatistics] = useState(false);
  const [consentLoaded, setConsentLoaded] = useState(false);
  const [consentSaving, setConsentSaving] = useState(false);
  const [consentError, setConsentError] = useState<string | null>(null);
  const [finishing, setFinishing] = useState(false);
  const { colors } = useTheme();

  const finishOnboarding = async () => {
    setFinishing(true);
    try {
      await markOnboardingComplete();
      router.replace("/(tabs)/map");
    } catch (cause) {
      Alert.alert(
        "Configuration non enregistrée",
        cause instanceof Error
          ? `L’application peut continuer, mais l’onboarding pourrait réapparaître au prochain démarrage. ${cause.message}`
          : "L’application peut continuer, mais l’onboarding pourrait réapparaître au prochain démarrage.",
        [
          { text: "Réessayer", onPress: () => void finishOnboarding() },
          { text: "Continuer", onPress: () => router.replace("/(tabs)/map") },
        ],
      );
    } finally {
      setFinishing(false);
    }
  };

  useEffect(() => {
    let active = true;
    const loadConsent = async () => {
      try {
        const result = await api.getStatisticsConsent();
        if (active) setStatistics(result.statistics.granted === true);
      } catch (cause) {
        if (active) setConsentError(cause instanceof ApiError ? cause.message : "Le choix statistique n’a pas pu être chargé.");
      } finally {
        if (active) setConsentLoaded(true);
      }
    };
    void loadConsent();
    return () => {
      active = false;
    };
  }, []);

  const updateStatistics = async (granted: boolean) => {
    setConsentSaving(true);
    setConsentError(null);
    try {
      const result = await api.setStatisticsConsent(granted, STATISTICS_POLICY_VERSION);
      setStatistics(result.statistics.granted === true);
    } catch (cause) {
      setConsentError(cause instanceof ApiError ? cause.message : "Votre choix n’a pas pu être enregistré.");
    } finally {
      setConsentSaving(false);
    }
  };

  const requestLocation = async () => {
    try {
      const result = await requestForegroundLocation();
      if (result.granted) {
        await finishOnboarding();
      } else {
        router.push("/(onboarding)/permissions?demo=denied");
      }
    } catch {
      Alert.alert("Position indisponible", "Impossible d’obtenir votre position pour le moment.");
    }
  };

  return (
    <AppScreen scroll contentStyle={styles.content}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Retour" onPress={() => router.back()} style={[styles.back, { backgroundColor: colors.surface }]}>
          <AppText style={{ fontSize: 20 }}>‹</AppText>
        </Pressable>
        <AppText variant="title">Autorisations</AppText>
      </View>
      <View style={[styles.hero, { backgroundColor: colors.primarySoft }]}>
        <View style={[styles.heroIcon, { backgroundColor: colors.surface }]}>
          <IconShieldCheck size={27} color={colors.primary} />
        </View>
        <AppText style={{ color: colors.primary, fontFamily: typography.semibold, fontSize: 10 }}>PREMIER DÉMARRAGE</AppText>
        <AppText variant="title" style={styles.heroTitle}>Vos choix de localisation</AppText>
        <AppText variant="muted">Vous pouvez les modifier à tout moment dans les réglages.</AppText>
      </View>
      <AppCard>
        <View style={styles.row}>
          <View style={[styles.itemIcon, { backgroundColor: colors.primarySoft }]}>
            <IconMapPin size={22} color={colors.primary} />
          </View>
          <View style={styles.copy}>
            <AppText style={{ fontFamily: typography.semibold }}>Localisation pour la navigation</AppText>
            <AppText variant="muted">
              {denied
                ? "Autorisation Android refusée. La carte reste consultable sans position en direct."
                : "Autorisez la localisation dans Android pour voir votre position et suivre un trajet."}
            </AppText>
          </View>
        </View>
      </AppCard>
      <AppCard>
        <View style={styles.row}>
          <View style={styles.copy}>
            <AppPillText>FACULTATIF</AppPillText>
            <AppText style={{ fontFamily: typography.semibold }}>Contribuer aux statistiques</AppText>
          </View>
          <Switch
            accessibilityLabel="Consentement aux statistiques"
            disabled={!consentLoaded || consentSaving}
            value={statistics}
            onValueChange={(granted) => void updateStatistics(granted)}
            trackColor={{ true: colors.primary }}
          />
        </View>
        <AppText variant="muted">
          Si vous l’activez, vos observations de position aident à estimer le trafic. Ce choix ne change pas l’accès au guidage.
        </AppText>
        {consentError ? <AppBanner tone="danger" title="Choix non enregistré" message={consentError} /> : null}
        {!consentLoaded && !consentError ? <AppText variant="muted">Chargement du choix enregistré…</AppText> : null}
      </AppCard>
      {denied ? (
        <>
          <AppButton variant="outline" onPress={() => void Linking.openSettings()}>Ouvrir les réglages Android</AppButton>
          <AppButton disabled={finishing} onPress={() => void finishOnboarding()}>
            <ButtonLabel>{finishing ? "Enregistrement…" : "Continuer vers la carte"}</ButtonLabel>
          </AppButton>
        </>
      ) : (
        <>
          <AppButton disabled={finishing} onPress={() => void requestLocation()}><ButtonLabel>{finishing ? "Enregistrement…" : "Autoriser la localisation"}</ButtonLabel></AppButton>
          <AppButton disabled={finishing} variant="quiet" onPress={() => void finishOnboarding()}>
            <AppText style={{ color: colors.primary, fontFamily: typography.semibold }}>Continuer sans localisation</AppText>
          </AppButton>
        </>
      )}
    </AppScreen>
  );
}

function AppPillText({ children }: { children: string }) {
  const { colors } = useTheme();
  return <AppText style={{ color: colors.primary, fontFamily: typography.semibold, fontSize: 10 }}>{children}</AppText>;
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, gap: spacing.md, padding: spacing.xl },
  header: { alignItems: "center", flexDirection: "row", gap: spacing.md },
  back: { alignItems: "center", borderRadius: 12, height: 42, justifyContent: "center", width: 42 },
  hero: { borderRadius: 20, gap: spacing.sm, padding: spacing.lg },
  heroIcon: { alignItems: "center", borderRadius: 15, height: 52, justifyContent: "center", width: 52 },
  heroTitle: { fontSize: 24 },
  row: { alignItems: "center", flexDirection: "row", gap: spacing.md },
  itemIcon: { alignItems: "center", borderRadius: 12, height: 44, justifyContent: "center", width: 44 },
  copy: { flex: 1, gap: spacing.xs },
});
