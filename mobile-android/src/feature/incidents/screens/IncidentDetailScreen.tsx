import { useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { IconAlertTriangle, IconCheck, IconCurrentLocation, IconX } from "@tabler/icons-react-native";
import { AppBanner, AppButton, AppCard, AppPill, AppScreen, AppText, ButtonLabel, ThemeToggle } from "@/src/core/ui";
import { spacing, typography, useTheme } from "@/src/core/theme";
import { useNetworkStatus } from "@/src/core/network/useNetworkStatus";
import { ApiError, api, type Incident } from "@/src/core/api";
import { readCachedIncidents } from "@/src/feature/incidents/incidentCache";
import { OpenFreeMapMapProvider } from "@/src/feature/map/components/MapProvider";
import { recordNotification } from "@/src/feature/notifications/notificationStore";

function incidentTitle(type: Incident["type"]): string {
  switch (type) {
    case "ACCIDENT": return "Accident";
    case "EMBOUTEILLAGE": return "Embouteillage";
    case "ROUTE_BLOQUEE": return "Route bloquée";
    case "TRAVAUX": return "Travaux";
    case "DANGER": return "Danger";
    case "AUTRE": return "Autre incident";
  }
}

function incidentStatus(status: Incident["status"]): string {
  switch (status) {
    case "DETECTE": return "À vérifier";
    case "CONFIRME": return "Confirmé";
    case "EN_COURS": return "En cours";
    case "RESOLU": return "Résolu";
    case "EXPIRE": return "Expiré";
  }
}

function formatUpdatedAt(timestamp: string): string {
  const parsed = Date.parse(timestamp);
  if (!Number.isFinite(parsed)) return "Date de mise à jour indisponible";
  const minutes = Math.max(0, Math.floor((Date.now() - parsed) / 60_000));
  if (minutes < 1) return "Mis à jour à l’instant";
  if (minutes < 60) return `Mis à jour il y a ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return `Mis à jour il y a ${hours} h`;
}

function formatReportedAt(timestamp: string): string {
  const parsed = Date.parse(timestamp);
  if (!Number.isFinite(parsed)) return "Date de signalement indisponible";
  return new Date(parsed).toLocaleString("fr-FR", {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function incidentIsActive(incident: Incident): boolean {
  const expiresAt = Date.parse(incident.expiresAt);
  return incident.status !== "EXPIRE" && Number.isFinite(expiresAt) && expiresAt > Date.now();
}

export default function IncidentDetailScreen() {
  const params = useLocalSearchParams<{ id?: string; demo?: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const { isOffline } = useNetworkStatus();
  const [incident, setIncident] = useState<Incident | null>(null);
  const [loading, setLoading] = useState(true);
  const [usingCachedData, setUsingCachedData] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [responseError, setResponseError] = useState<string | null>(null);
  const [responding, setResponding] = useState(false);
  const [retry, setRetry] = useState(0);
  const offline = params.demo === "offline" || isOffline;

  useEffect(() => {
    let active = true;

    const load = async () => {
      setLoading(true);
      setError(null);
      setUsingCachedData(false);
      if (params.demo === "expired") {
        setIncident(null);
        setError("Ce signalement n’est plus accessible ou a expiré.");
        return;
      }
      if (!params.id) {
        setIncident(null);
        setError("Identifiant d’incident manquant.");
        return;
      }
      if (offline) {
        const cached = await readCachedIncidents();
        if (!active) return;
        const match = cached.find((item) => item.id === params.id);
        setIncident(match ?? null);
        setUsingCachedData(Boolean(match));
        if (!match) setError("Cet incident n’est pas enregistré sur cet appareil.");
        return;
      }
      try {
        const response = await api.getIncident(params.id);
        if (active) {
          if (!incidentIsActive(response)) {
            setIncident(null);
            setError("Ce signalement n’est plus accessible ou a expiré.");
          } else {
            setIncident(response);
          }
        }
      } catch (cause) {
        if (!active) return;
        if (cause instanceof ApiError && cause.status === 404) {
          setIncident(null);
          setError(cause.message);
          return;
        }
        try {
          const cached = await readCachedIncidents();
          if (!active) return;
          const match = cached.find((item) => item.id === params.id && incidentIsActive(item));
          if (match) {
            setIncident(match);
            setUsingCachedData(true);
          } else {
            setIncident(null);
            setError(cause instanceof ApiError ? cause.message : "Impossible de charger cet incident.");
          }
        } catch (cacheCause) {
          if (!active) return;
          setIncident(null);
          setError(cacheCause instanceof Error ? cacheCause.message : "Impossible de charger les données de l’incident.");
        }
      }
    };

    void load()
      .catch((cause: unknown) => {
        if (active) {
          setIncident(null);
          setError(cause instanceof Error ? cause.message : "Impossible de charger cet incident.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [offline, params.demo, params.id, retry]);

  const respond = async (kind: "CONFIRMATION" | "CONTESTATION") => {
    if (!incident || usingCachedData) return;
    setResponding(true);
    setResponseError(null);
    try {
      const result = await api.respondToIncident(incident.id, kind);
      setIncident(result.incident);
      void recordNotification({
        eventKey: `incident-response:${incident.id}`,
        category: "INCIDENT",
        title: kind === "CONFIRMATION" ? "Incident confirmé" : "Incident contesté",
        message: kind === "CONFIRMATION"
          ? "Votre confirmation a été enregistrée."
          : "Votre contestation a été enregistrée.",
        target: { screen: "incident", incidentId: incident.id },
      }).catch((cause: unknown) => {
        Alert.alert(
          "Notification non enregistrée",
          cause instanceof Error ? cause.message : "Votre réponse est enregistrée, mais sa notification locale n’a pas été conservée.",
        );
      });
    } catch (cause) {
      setResponseError(cause instanceof ApiError ? cause.message : "Votre réponse n’a pas pu être enregistrée.");
    } finally {
      setResponding(false);
    }
  };

  if (loading) {
    return (
      <AppScreen>
        <AppText variant="heading" style={styles.notFound}>Chargement de l’incident…</AppText>
      </AppScreen>
    );
  }

  if (!incident || incident.status === "EXPIRE") {
    return (
      <AppScreen>
        <AppText variant="heading" style={styles.notFound}>Incident indisponible</AppText>
        <AppText variant="muted" style={styles.notFound}>{error ?? "Ce signalement n’est plus accessible ou a expiré."}</AppText>
        {!offline && error ? <AppButton variant="outline" onPress={() => setRetry((value) => value + 1)}>Réessayer</AppButton> : null}
        <AppButton variant="outline" onPress={() => router.back()}>Retour aux incidents</AppButton>
      </AppScreen>
    );
  }

  const isReporter = incident.myResponse === "REPORTER";
  const hasResponded = incident.myResponse === "CONFIRMATION" || incident.myResponse === "CONTESTATION";
  const statusTone = incident.status === "CONFIRME" || incident.status === "RESOLU" ? "success" : "warning";
  const center = { lat: incident.latitude, lon: incident.longitude };

  return (
    <AppScreen>
      <View style={[styles.header, { backgroundColor: colors.surface }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Retour aux incidents" onPress={() => router.back()} style={[styles.back, { backgroundColor: colors.surfaceAlt }]}>
          <AppText>‹</AppText>
        </Pressable>
        <AppText variant="title" style={styles.flex}>Détail de l’incident</AppText>
        <ThemeToggle />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {usingCachedData ? <AppBanner title="Données enregistrées" message="La dernière version enregistrée de cet incident est affichée." /> : null}
        <AppCard>
          <View style={styles.row}>
            <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
              <IconAlertTriangle size={20} color={colors.primary} />
            </View>
            <View style={styles.flex}>
              <AppText variant="title">{incidentTitle(incident.type)}</AppText>
              <AppText variant="muted">Localisation approximative · Antananarivo</AppText>
            </View>
          </View>
          <View style={styles.row}>
            <AppPill tone="neutral">Gravité non fournie</AppPill>
            <AppPill tone={statusTone}>{incidentStatus(incident.status)}</AppPill>
          </View>
          <AppText>{incident.description ?? "Description non disponible."}</AppText>
        </AppCard>
        {offline ? (
          <AppCard>
            <AppText variant="title">Carte indisponible hors connexion</AppText>
            <AppText variant="muted">La carte nécessite une connexion internet.</AppText>
          </AppCard>
        ) : (
          <OpenFreeMapMapProvider center={center} variant="incident" height={185} showPin />
        )}
        <AppCard>
          <AppText variant="label">Localisation</AppText>
          <AppText style={{ fontFamily: typography.semibold }}>Antananarivo · position approximative</AppText>
          <AppText variant="muted">Signalé le {formatReportedAt(incident.startedAt)}</AppText>
          <AppText variant="muted">{formatUpdatedAt(incident.updatedAt)}</AppText>
          <AppText variant="muted">{incident.reporterCount} signalement{incident.reporterCount === 1 ? "" : "s"} · {incident.confirmationCount} confirmation{incident.confirmationCount === 1 ? "" : "s"}</AppText>
        </AppCard>
        {responseError ? <AppBanner tone="danger" title="Réponse non enregistrée" message={responseError} /> : null}
        {hasResponded ? (
          <AppBanner
            tone={incident.myResponse === "CONFIRMATION" ? "success" : "danger"}
            title={incident.myResponse === "CONFIRMATION" ? "Vous avez confirmé cet incident" : "Vous avez contesté cet incident"}
            message="Votre réponse a été enregistrée. Une seule réponse est autorisée."
          />
        ) : isReporter ? (
          <AppBanner tone="info" title="Vous avez signalé cet incident" message="Votre signalement est visible et peut être confirmé par d’autres personnes." />
        ) : !offline && !usingCachedData && incident.status !== "RESOLU" ? (
          <>
            <AppText variant="title">L’incident est-il toujours présent ?</AppText>
            <AppText variant="muted">Une seule réponse par incident.</AppText>
            <View style={styles.row}>
              <AppButton disabled={responding} onPress={() => void respond("CONFIRMATION")}>
                <View style={styles.buttonRow}><IconCheck size={17} color={colors.onPrimary} /><ButtonLabel>{responding ? "Envoi…" : "Confirmer"}</ButtonLabel></View>
              </AppButton>
              <AppButton disabled={responding} variant="outline" onPress={() => void respond("CONTESTATION")}>
                <View style={styles.buttonRow}><IconX size={17} color={colors.primary} /><AppText style={{ color: colors.primary, fontFamily: typography.semibold }}>Contester</AppText></View>
              </AppButton>
            </View>
          </>
        ) : null}
      </ScrollView>
      <View style={styles.footer}>
        {offline ? (
          <AppButton variant="outline" onPress={() => setRetry((value) => value + 1)}>
            <View style={styles.buttonRow}><IconCurrentLocation size={17} color={colors.primary} /><AppText style={{ color: colors.primary, fontFamily: typography.semibold }}>Réessayer la connexion</AppText></View>
          </AppButton>
        ) : (
          <AppButton variant="outline" onPress={() => router.replace("/(tabs)/map")}>Voir sur la carte</AppButton>
        )}
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: "center", flexDirection: "row", gap: spacing.md, padding: spacing.md },
  back: { alignItems: "center", borderRadius: 14, height: 44, justifyContent: "center", width: 44 },
  flex: { flex: 1 },
  content: { gap: spacing.md, padding: spacing.lg },
  row: { alignItems: "center", flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  icon: { alignItems: "center", borderRadius: 14, height: 44, justifyContent: "center", width: 44 },
  buttonRow: { alignItems: "center", flexDirection: "row", gap: 7 },
  footer: { padding: spacing.lg },
  notFound: { marginHorizontal: spacing.xl, marginTop: 80, textAlign: "center" },
});
