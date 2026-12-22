import { useEffect, useState, type ReactNode } from "react";
import { Modal, ScrollView, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { IconClock, IconFlag, IconRoute, IconTrash } from "@tabler/icons-react-native";
import { AppBanner, AppButton, AppCard, AppHeader, AppPill, AppScreen, AppText, ButtonLabel } from "@/src/core/ui";
import { spacing, typography, useTheme } from "@/src/core/theme";
import { listTripHistory, removeTrip } from "@/src/feature/navigation/tripStore";
import { toHistoryTrip, type HistoryTrip } from "@/src/feature/history/historyUtils";

export default function HistoryDetailScreen() {
  const params = useLocalSearchParams<{ id?: string; demo?: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [trip, setTrip] = useState<HistoryTrip | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const history = await listTripHistory();
        const summary = history.find((item) => item.id === params.id);
        if (active) setTrip(summary ? toHistoryTrip(summary) : null);
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "Impossible de charger ce trajet.");
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [params.id]);

  const deleteTrip = async () => {
    if (!trip) return;
    setDeleting(true);
    setError(null);
    try {
      await removeTrip(trip.id);
      setConfirmDelete(false);
      router.replace({ pathname: "/(tabs)/history", params: { deleted: trip.id } });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Le trajet n’a pas pu être supprimé.");
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <AppScreen>
        <AppHeader title="Détail du trajet" back />
        <View style={styles.centered}><AppText variant="muted">Chargement du trajet…</AppText></View>
      </AppScreen>
    );
  }

  if (!trip || params.demo === "notfound") {
    return (
      <AppScreen>
        <AppHeader title="Détail du trajet" back />
        <View style={styles.centered}>
          <AppText variant="title">Trajet introuvable</AppText>
          <AppText variant="muted">{error ?? "Ce trajet n’est plus disponible dans votre historique."}</AppText>
          <AppButton variant="outline" onPress={() => router.replace("/(tabs)/history")}>Retour à l’historique</AppButton>
        </View>
      </AppScreen>
    );
  }

  const interrupted = trip.status === "INTERROMPU";
  const expired = trip.status === "EXPIRE";
  const statusTone = interrupted || expired ? "warning" : "success";

  return (
    <AppScreen>
      <AppHeader title="Détail du trajet" back />
      <ScrollView contentContainerStyle={styles.content}>
        {error ? <AppBanner tone="danger" title="Action impossible" message={error} /> : null}
        {params.demo === "map-error" ? (
          <AppBanner title="Carte indisponible" message="Aucun tracé GPS n’a été conservé pour ce résumé." />
        ) : (
          <AppCard>
            <AppText variant="title">Carte du trajet non conservée</AppText>
            <AppText variant="muted">Seul le résumé de ce déplacement est enregistré sur cet appareil. Aucun tracé GPS brut n’est stocké.</AppText>
          </AppCard>
        )}
        {params.demo === "expired" ? (
          <AppBanner title="Trajet expiré" message="Ce résumé n’est plus disponible pour la reprise de navigation." />
        ) : null}
        {expired ? (
          <AppBanner title="Reprise expirée" message="La période de reprise de ce trajet est dépassée." />
        ) : null}
        <AppCard>
          <View style={styles.row}>
            <AppText style={styles.flex}>{trip.date}</AppText>
            <AppPill tone={statusTone}>{trip.statusLabel}</AppPill>
          </View>
          <DetailValue label="Départ" value={trip.from} />
          <DetailValue label="Destination" value={trip.to} />
          <DetailValue label="Début · fin" value={`${trip.departure} · ${trip.arrival}`} />
        </AppCard>
        <AppText variant="title">Résumé</AppText>
        <View style={styles.stats}>
          <Metric icon={<IconRoute size={16} color={colors.primary} />} value={trip.kilometers === "—" ? "—" : `${trip.kilometers} km`} label="Distance prévue" />
          <Metric icon={<IconClock size={16} color={colors.primary} />} value={`${trip.minutes} min`} label="Durée effective" />
          <Metric icon={<IconClock size={16} color={colors.primary} />} value={trip.departure} label="Départ" />
          <Metric icon={<IconFlag size={16} color={colors.primary} />} value={trip.arrival} label={expired ? "Expiration" : interrupted ? "Interruption" : "Fin"} />
        </View>
      </ScrollView>
      <View style={styles.footer}>
        <AppButton variant="danger" onPress={() => setConfirmDelete(true)}>
          <View style={styles.row}>
            <IconTrash size={17} color={colors.danger} />
            <AppText style={{ color: colors.danger, fontFamily: typography.semibold }}>Supprimer ce trajet</AppText>
          </View>
        </AppButton>
      </View>
      <Modal transparent animationType="fade" visible={confirmDelete} onRequestClose={() => setConfirmDelete(false)}>
        <View style={[styles.modalBackdrop, { backgroundColor: colors.overlay }]}>
          <View style={[styles.dialog, { backgroundColor: colors.surface }]}>
            <View style={[styles.deleteIcon, { backgroundColor: colors.dangerSoft }]}>
              <IconTrash size={19} color={colors.danger} />
            </View>
            <AppText variant="title">Supprimer ce trajet ?</AppText>
            <AppText style={{ fontFamily: typography.semibold }}>{trip.from} → {trip.to}</AppText>
            <AppText variant="muted">{trip.dateLong} · {trip.minutes} min{trip.kilometers !== "—" ? ` · ${trip.kilometers} km` : ""}</AppText>
            <AppText variant="muted">Seul ce résumé sera supprimé de votre historique. Cette action est définitive.</AppText>
            <View style={styles.row}>
              <AppButton disabled={deleting} variant="outline" onPress={() => setConfirmDelete(false)}>Annuler</AppButton>
              <AppButton disabled={deleting} variant="danger" onPress={() => void deleteTrip()}>
                <ButtonLabel tone="danger">{deleting ? "Suppression…" : "Supprimer"}</ButtonLabel>
              </AppButton>
            </View>
          </View>
        </View>
      </Modal>
    </AppScreen>
  );
}

function DetailValue({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.value}>
      <AppText variant="label">{label}</AppText>
      <AppText style={{ fontFamily: typography.semibold }}>{value}</AppText>
      <View style={[styles.separator, { backgroundColor: colors.line }]} />
    </View>
  );
}

function Metric({ icon, value, label }: { icon: ReactNode; value: string; label: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.metric, { backgroundColor: colors.surface, borderColor: colors.line }]}>
      {icon}
      <AppText variant="title">{value}</AppText>
      <AppText variant="label">{label}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md, padding: spacing.lg },
  flex: { flex: 1 },
  row: { alignItems: "center", flexDirection: "row", gap: spacing.sm },
  value: { gap: 2 },
  separator: { height: StyleSheet.hairlineWidth, marginTop: 6 },
  stats: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  metric: { borderRadius: 14, borderWidth: 1, flexBasis: "48%", flexGrow: 1, gap: 4, padding: 11 },
  footer: { padding: spacing.lg },
  modalBackdrop: { alignItems: "center", flex: 1, justifyContent: "center", padding: spacing.xl },
  dialog: { borderRadius: 22, gap: spacing.md, maxWidth: 360, padding: spacing.xl, width: "100%" },
  deleteIcon: { alignItems: "center", borderRadius: 12, height: 40, justifyContent: "center", width: 40 },
  centered: { flex: 1, gap: spacing.md, justifyContent: "center", padding: spacing.xl },
});
