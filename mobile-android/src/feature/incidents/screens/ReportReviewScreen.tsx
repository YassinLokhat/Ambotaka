import { useState } from "react";
import * as Crypto from "expo-crypto";
import { Alert, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { AppBanner, AppButton, AppCard, AppHeader, AppPill, AppScreen, AppText, ButtonLabel } from "@/src/core/ui";
import { spacing, typography, useTheme } from "@/src/core/theme";
import { useNetworkStatus } from "@/src/core/network/useNetworkStatus";
import { ApiError, api, type IncidentType } from "@/src/core/api";
import { OpenFreeMapMapProvider } from "@/src/feature/map/components/MapProvider";
import { recordNotification } from "@/src/feature/notifications/notificationStore";

export default function ReportReviewScreen() {
  const params = useLocalSearchParams<{ category?: string; description?: string; severity?: string; location?: string; lat?: string; lon?: string; demo?: string }>();
  const router = useRouter();
  const { isOffline } = useNetworkStatus();
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(params.demo === "error");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [clientReportId] = useState(() => Crypto.randomUUID());
  const send = async () => {
    const lat = Number(params.lat);
    const lon = Number(params.lon);
    if (!params.lat || !params.lon || !Number.isFinite(lat) || !Number.isFinite(lon)) {
      setFailed(true);
      setErrorMessage("Choisissez une position valide avant d’envoyer le signalement.");
      return;
    }
    if (isOffline) {
      setFailed(true);
      setErrorMessage("Vous êtes hors connexion. Reconnectez-vous puis réessayez l’envoi.");
      return;
    }

    setSending(true);
    setFailed(false);
    setErrorMessage(null);
    const typeByCategory: Record<string, IncidentType> = {
      "Danger sur la route": "DANGER",
      Accident: "ACCIDENT",
      "Route bloquée": "ROUTE_BLOQUEE",
      "Nid-de-poule": "DANGER",
      Inondation: "DANGER",
      "Feu de signalisation en panne": "DANGER",
    };
    const description = [
      params.category && !["Accident", "Route bloquée"].includes(params.category) ? `Catégorie : ${params.category}` : null,
      params.severity ? `Gravité : ${params.severity}` : null,
      params.description?.trim() || null,
    ].filter((value): value is string => value !== null).join(" — ");
    if (description.length > 300) {
      setSending(false);
      setFailed(true);
      setErrorMessage("La catégorie, la gravité et la description dépassent la limite autorisée de 300 caractères.");
      return;
    }

    try {
      const response = await api.reportIncident({
        type: typeByCategory[params.category ?? ""] ?? "AUTRE",
        description: description || undefined,
        location: { lat, lon },
        clientReportId,
      });
      void recordNotification({
        eventKey: `report:${response.report.id}`,
        category: "INCIDENT",
        title: "Signalement envoyé",
        message: "Votre signalement a été transmis et attend sa vérification.",
        target: { screen: "incident", incidentId: response.incident.id },
      }).catch((cause: unknown) => {
        Alert.alert(
          "Notification non enregistrée",
          cause instanceof Error ? cause.message : "Le signalement est envoyé, mais sa notification locale n’a pas été enregistrée.",
        );
      });
      router.replace({
        pathname: "/report-sent",
        params: {
          category: params.category,
          location: params.location,
          incidentId: response.incident.id,
          reportId: response.report.id,
        },
      });
    } catch (cause) {
      setFailed(true);
      setErrorMessage(cause instanceof ApiError ? cause.message : "Le signalement n’a pas pu être envoyé.");
    } finally {
      setSending(false);
    }
  };
  const lat = Number(params.lat);
  const lon = Number(params.lon);
  const center = Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : undefined;

  return (
    <AppScreen>
      <AppHeader title="Vérifier le signalement" back />
      <View style={styles.content}>
        <View style={styles.step}><AppPill>2 SUR 2</AppPill><AppText variant="label">Vérification</AppText></View>
        {failed ? <AppBanner tone="danger" title="Envoi non confirmé" message={errorMessage ?? "Vos informations sont conservées. Vérifiez la connexion, puis réessayez."} /> : null}
        <AppCard>
          <SummaryRow label="Catégorie" value={params.category ?? ""} onEdit={() => router.back()} />
          <SummaryRow label="Description" value={params.description || "—"} onEdit={() => router.back()} />
          <SummaryRow label="Gravité" value={params.severity || "—"} onEdit={() => router.back()} />
          <SummaryRow
            label="Localisation"
            value={params.location ?? ""}
            onEdit={() => router.push({
              pathname: "/report-location",
              params: {
                category: params.category,
                description: params.description,
                severity: params.severity,
                lat: params.lat,
                lon: params.lon,
              },
            })}
          />
          <OpenFreeMapMapProvider center={center} variant="report" height={142} showPin />
        </AppCard>
        <AppBanner
          tone="info"
          title="Avant de transmettre"
          message="Votre signalement sera examiné. Son envoi ne confirme pas à lui seul un incident."
        />
        <View style={styles.footer}>
          <AppButton disabled={sending} onPress={() => void send()}>
            <ButtonLabel>{sending ? "Envoi en cours…" : failed ? "Réessayer l’envoi" : "Envoyer le signalement"}</ButtonLabel>
          </AppButton>
        </View>
      </View>
    </AppScreen>
  );
}

function SummaryRow({ label, value, onEdit }: { label: string; value: string; onEdit: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={styles.summaryRow}>
      <View style={styles.copy}>
        <AppText variant="label">{label}</AppText>
        <AppText style={{ fontFamily: typography.semibold }}>{value}</AppText>
      </View>
      <AppButton variant="quiet" onPress={onEdit}>Modifier</AppButton>
      <View style={[styles.separator, { backgroundColor: colors.line }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1, gap: spacing.md, padding: spacing.xl },
  step: { alignItems: "center", flexDirection: "row", gap: 8 },
  summaryRow: { alignItems: "center", flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" },
  copy: { flex: 1, gap: 2 },
  separator: { height: StyleSheet.hairlineWidth, marginVertical: spacing.xs, width: "100%" },
  footer: { marginTop: "auto" },
});
