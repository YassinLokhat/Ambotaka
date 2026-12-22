import { useEffect, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import { IconAlertTriangle, IconCheck } from "@tabler/icons-react-native";
import { AppBanner, AppButton, AppCard, AppHeader, AppScreen, AppText, ButtonLabel } from "@/src/core/ui";
import { spacing, typography, useTheme } from "@/src/core/theme";
import { getLastTrip, getTripSummary, type TripSummary } from "@/src/feature/navigation/tripStore";

function formatDuration(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  return `${minutes} min`;
}

function formatDistance(meters: number): string {
  return meters > 0
    ? `${(meters / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} km`
    : "Données insuffisantes";
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date indisponible"
    : date.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
}

function formatTime(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

export default function TripSummaryScreen() {
  const params = useLocalSearchParams<{ type?: string; tripId?: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const [summary, setSummary] = useState<TripSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const trip = params.tripId ? await getTripSummary(params.tripId) : await getLastTrip();
        if (active) setSummary(trip);
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "Le résumé du trajet est indisponible.");
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [params.tripId]);

  const interrupted = summary?.status === "INTERROMPU";
  const expired = summary?.status === "EXPIRE";
  const distanceAvailable = Boolean(summary && summary.distanceMeters > 0);

  return (
    <AppScreen scroll contentStyle={styles.content}>
      <AppHeader title="Résumé du trajet" back />
      {loading ? (
        <View style={styles.hero}><AppText variant="muted">Chargement du résumé…</AppText></View>
      ) : summary ? (
        <>
          <View style={styles.hero}>
            <View style={[styles.check, { backgroundColor: expired ? colors.warningSoft : colors.successSoft }]}>
              {expired
                ? <IconAlertTriangle size={23} color={colors.warning} />
                : <IconCheck size={23} color={colors.success} />}
            </View>
            <AppText variant="heading" style={styles.center}>
              {expired ? "Période de reprise expirée" : interrupted ? "Navigation interrompue" : "Trajet terminé"}
            </AppText>
            <AppText variant="muted" style={styles.center}>
              {expired
                ? "Ce trajet ne peut plus être repris."
                : interrupted
                  ? "Résumé du trajet jusqu’à son interruption."
                  : `Destination : ${summary.destinationName}`}
            </AppText>
          </View>
          <AppBanner
            title="Carte du trajet non conservée"
            message="Le résumé ne contient ni parcours dessiné ni trace GPS brute."
          />
          {error ? <AppBanner tone="danger" title="Résumé incomplet" message={error} /> : null}
          <View style={styles.row}>
            <Metric value={formatDuration(summary.durationSeconds)} label="Durée effective" />
            <Metric value={formatDistance(summary.distanceMeters)} label="Distance prévue" />
          </View>
          <AppCard>
            <SummaryLine label="Départ" value="Ma position" />
            <SummaryLine label="Destination" value={summary.destinationName || "Destination non conservée"} />
            <SummaryLine label="Le" value={formatDate(summary.endedAt)} />
            <SummaryLine label="Début · fin" value={`${formatTime(summary.startedAt)} · ${formatTime(summary.endedAt)}`} />
          </AppCard>
          {!distanceAvailable ? (
            <AppBanner tone="warning" title="Données insuffisantes" message="La distance du trajet n’a pas pu être déterminée." />
          ) : null}
        </>
      ) : (
        <View style={styles.hero}>
          <AppText variant="title">Résumé indisponible</AppText>
          <AppText variant="muted" style={styles.center}>{error ?? "Aucun résumé de trajet n’a été enregistré sur cet appareil."}</AppText>
        </View>
      )}
      <AppButton onPress={() => router.replace("/(tabs)/history")}>
        <View style={styles.buttonRow}>
          <IconCheck size={17} color={colors.onPrimary} />
          <ButtonLabel>Voir l’historique</ButtonLabel>
        </View>
      </AppButton>
      <AppButton variant="outline" onPress={() => router.replace("/(tabs)/map")}>Retour à la carte</AppButton>
    </AppScreen>
  );
}

function Metric({ value, label }: { value: string; label: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.metric, { backgroundColor: colors.surface }]}>
      <AppText style={{ fontFamily: typography.display, fontSize: 19 }}>{value}</AppText>
      <AppText variant="label">{label}</AppText>
    </View>
  );
}

function SummaryLine({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.summaryLine}>
      <AppText variant="muted">{label}</AppText>
      <AppText style={{ fontFamily: typography.semibold }}>{value}</AppText>
      <View style={[styles.separator, { backgroundColor: colors.line }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md, padding: spacing.lg },
  hero: { alignItems: "center", gap: 4, padding: spacing.md },
  check: { alignItems: "center", borderRadius: 14, height: 46, justifyContent: "center", marginBottom: 5, width: 46 },
  center: { textAlign: "center" },
  row: { flexDirection: "row", gap: spacing.sm },
  metric: { borderRadius: 13, flex: 1, gap: 3, padding: 11 },
  summaryLine: { alignItems: "center", flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 6 },
  separator: { height: StyleSheet.hairlineWidth, marginVertical: 3, width: "100%" },
  buttonRow: { alignItems: "center", flexDirection: "row", gap: 8 },
});
