import { useLocalSearchParams, useRouter } from "expo-router";
import { Image, Pressable, StyleSheet, View } from "react-native";
import { IconAlertTriangle, IconMap, IconRoute } from "@tabler/icons-react-native";
import { AppButton, AppScreen, AppText, ButtonLabel } from "@/src/core/ui";
import { spacing, typography, useTheme } from "@/src/core/theme";
import { OpenFreeMapMapProvider } from "@/src/feature/map/components/MapProvider";

const steps = [
  {
    icon: IconMap,
    kicker: "TRAFIC EN DIRECT",
    caption: "Fluide · Ralenti · Dense",
    title: "Visualisez le trafic\nen temps réel",
    body: "Repérez les routes fluides, les ralentissements et les incidents avant de prendre la route.",
  },
  {
    icon: IconRoute,
    kicker: "ITINÉRAIRES",
    caption: "Durée · Distance · Trafic",
    title: "Choisissez le trajet\nqui vous convient",
    body: "Comparez la durée, la distance et l’état du trafic avant de choisir votre itinéraire.",
  },
  {
    icon: IconAlertTriangle,
    kicker: "SIGNALEMENT",
    caption: "Danger sur la route",
    title: "Améliorez l’info trafic\nen signalant un incident",
    body: "Signalez les incidents que vous observez, à l’arrêt et en sécurité. La contribution statistique reste facultative.",
  },
] as const;

export default function DiscoveryScreen() {
  const params = useLocalSearchParams<{ step?: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const parsed = Number(params.step ?? "0");
  const step = Number.isInteger(parsed) && parsed >= 0 && parsed < steps.length ? parsed : 0;
  const item = steps[step]!;
  const Icon = item.icon;
  const go = (next: number) => {
    if (next < 0) return;
    if (next >= steps.length) {
      router.push("/(onboarding)/permissions");
      return;
    }
    router.push(`/(onboarding)/discovery/${next}`);
  };

  return (
    <AppScreen scroll contentStyle={styles.content}>
      <View style={styles.brandRow}>
        <Image
          accessibilityLabel="Logo Ambotaka"
          resizeMode="contain"
          source={require("../../../../assets/branding/ambotaka-logo.png")}
          style={styles.brandMark}
        />
        <AppText style={styles.brand}>Ambotaka</AppText>
        <Pressable onPress={() => router.push("/(onboarding)/permissions")} accessibilityRole="button">
          <AppText style={{ color: colors.primary, fontFamily: typography.semibold }}>Passer</AppText>
        </Pressable>
      </View>
      <OpenFreeMapMapProvider variant={step === 1 ? "routes" : "city"} height={305} showPin={step === 0} />
      <View style={[styles.caption, { backgroundColor: colors.surface, borderColor: colors.line }]}>
        <View style={[styles.captionIcon, { backgroundColor: colors.primarySoft }]}>
          <Icon size={19} color={colors.primary} />
        </View>
        <View style={styles.captionCopy}>
          <AppText style={{ color: colors.primary, fontFamily: typography.semibold, fontSize: 10 }}>{item.kicker}</AppText>
          <AppText style={{ fontSize: 12 }}>{item.caption}</AppText>
        </View>
      </View>
      <AppText style={styles.heading}>{item.title}</AppText>
      <AppText variant="muted" style={styles.body}>{item.body}</AppText>
      <View style={styles.footer}>
        <AppText variant="label">{step + 1} / 3</AppText>
        <AppButton onPress={() => go(step + 1)}>
          <ButtonLabel>{step === 2 ? "Commencer" : "Suivant"}</ButtonLabel>
        </AppButton>
        {step > 0 ? (
          <AppButton variant="quiet" onPress={() => go(step - 1)}>
            <AppText style={{ color: colors.primary, fontFamily: typography.semibold }}>Précédent</AppText>
          </AppButton>
        ) : null}
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, gap: spacing.lg, padding: spacing.xl },
  brandRow: { alignItems: "center", flexDirection: "row", gap: spacing.sm },
  brandMark: { borderRadius: 10, height: 36, width: 36 },
  brand: { flex: 1, fontFamily: typography.display, fontSize: 19 },
  caption: { alignItems: "center", borderRadius: 13, borderWidth: 1, flexDirection: "row", gap: 10, padding: 10 },
  captionIcon: { alignItems: "center", borderRadius: 10, height: 36, justifyContent: "center", width: 36 },
  captionCopy: { gap: 2 },
  heading: { fontFamily: typography.display, fontSize: 28, lineHeight: 35 },
  body: { fontSize: 14, lineHeight: 20 },
  footer: { gap: spacing.sm, marginTop: "auto", paddingTop: spacing.md },
});
