import { useLocalSearchParams, useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import { IconCheck } from "@tabler/icons-react-native";
import { AppButton, AppCard, AppPill, AppScreen, AppText, ButtonLabel } from "@/src/core/ui";
import { spacing, typography, useTheme } from "@/src/core/theme";

export default function ReportSentScreen() {
  const params = useLocalSearchParams<{ category?: string; location?: string; incidentId?: string; reportId?: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  return (
    <AppScreen>
      <View style={styles.content}>
        <View style={[styles.successIcon, { backgroundColor: colors.primarySoft }]}>
          <IconCheck size={23} color={colors.primary} />
        </View>
        <AppText variant="title" style={styles.center}>Signalement envoyé</AppText>
        <AppText variant="muted" style={styles.center}>
          Votre signalement a bien été transmis. Il doit encore être vérifié avant de confirmer un incident.
        </AppText>
        <AppCard>
          <View style={styles.row}>
            <AppText style={styles.flex}>{params.category}</AppText>
            <AppPill tone="success">Reçu</AppPill>
          </View>
          <AppText variant="muted">{params.location}</AppText>
        </AppCard>
        <AppButton onPress={() => router.replace(params.incidentId ? `/incident/${params.incidentId}` : "/(tabs)/incidents")}>
          <ButtonLabel>Voir le signalement</ButtonLabel>
        </AppButton>
        <AppButton variant="outline" onPress={() => router.replace("/(tabs)/incidents")}>Retour aux incidents</AppButton>
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1, gap: spacing.md, justifyContent: "center", padding: spacing.xl },
  successIcon: { alignItems: "center", alignSelf: "center", borderRadius: 15, height: 56, justifyContent: "center", width: 56 },
  center: { textAlign: "center" },
  row: { alignItems: "center", flexDirection: "row", gap: spacing.sm },
  flex: { flex: 1, fontFamily: typography.bold },
});
