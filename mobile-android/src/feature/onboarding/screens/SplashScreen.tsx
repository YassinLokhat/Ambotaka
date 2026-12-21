import { useEffect } from "react";
import { Image, View, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { AppText } from "@/src/core/ui";
import { useTheme, typography } from "@/src/core/theme";

export default function SplashScreen() {
  const router = useRouter();
  const { colors } = useTheme();

  useEffect(() => {
    const timer = setTimeout(() => {
      router.replace("/(onboarding)/discovery/0");
    }, 1800);
    return () => clearTimeout(timer);
  }, [router]);

  return (
    <View style={[styles.root, { backgroundColor: colors.splash }]}>
      <Image
        accessibilityLabel="Logo officiel Ambotaka"
        source={require("../../../../assets/branding/ambotaka-logo.png")}
        style={styles.logo}
      />
      <AppText style={[styles.name, { color: colors.nightText }]}>Ambotaka</AppText>
      <AppText style={[styles.subtitle, { color: colors.splashMuted }]}>Votre copilote à Antananarivo</AppText>
      <View style={[styles.progress, { backgroundColor: colors.splashTrack }]}>
      <View style={[styles.progressFill, { backgroundColor: colors.splashProgress }]} />
      </View>
      <AppText style={[styles.loading, { color: colors.splashMuted }]}>Chargement…</AppText>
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
});
