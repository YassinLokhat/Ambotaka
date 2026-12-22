import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect, useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import { AppBanner, AppButton, AppCard, AppHeader, AppPill, AppScreen, AppText, ButtonLabel } from "@/src/core/ui";
import { spacing, typography, useTheme } from "@/src/core/theme";
import { ApiError, api, type Recommendation, type RouteOption } from "@/src/core/api";
import { getForegroundLocation } from "@/src/core/location/foregroundLocation";
import { getActiveTrip, updateActiveTrip, type ActiveTrip } from "@/src/feature/navigation/tripStore";
import { OpenFreeMapMapProvider } from "@/src/feature/map/components/MapProvider";
import { formatRecommendationExpiry, isRecommendationCurrent } from "@/src/feature/navigation/recommendationUtils";

function formatDuration(seconds: number): string {
  return `${Math.max(1, Math.round(seconds / 60))} min`;
}

function formatDistance(meters: number): string {
  return meters >= 1000
    ? `${(meters / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} km`
    : `${Math.round(meters)} m`;
}

function toRouteOption(recommendation: Recommendation): RouteOption {
  return {
    id: recommendation.proposedRoute.id,
    distanceMeters: recommendation.proposedRoute.distanceMeters,
    durationSeconds: recommendation.proposedRoute.durationSeconds,
    estimatedDurationSeconds: recommendation.proposedRoute.durationSeconds,
    geometry: recommendation.proposedRoute.geometry,
    estimationSource: "INDISPONIBLE",
    steps: recommendation.proposedRoute.steps,
    recommended: true,
  };
}

function recommendationCopy(text: string): string {
  return /simul|démonstr|demonstr/i.test(text)
    ? "Les conditions de circulation ont été prises en compte."
    : text;
}

export default function RerouteScreen() {
  const router = useRouter();
  const [trip, setTrip] = useState<ActiveTrip | null>(null);
  const [recommendation, setRecommendation] = useState<Recommendation | null>(null);
  const [reason, setReason] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [staleRecommendation, setStaleRecommendation] = useState(false);
  const [now, setNow] = useState(0);
  const reload = useRef<(() => void) | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, []);

  useFocusEffect(useCallback(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      setReason(null);
      setStaleRecommendation(false);
      try {
        const activeTrip = await getActiveTrip();
        if (!active) return;
        setNow(Date.now());
        if (!activeTrip) {
          setTrip(null);
          setError("Aucun trajet actif ne peut être recalculé.");
          return;
        }
        setTrip(activeTrip);
        if (activeTrip.recommendation && isRecommendationCurrent(activeTrip.recommendation)) {
          setRecommendation(activeTrip.recommendation);
          return;
        }
        if (activeTrip.recommendation) {
          setRecommendation(null);
          const current = isRecommendationCurrent(activeTrip.recommendation);
          setStaleRecommendation(!current);
          if (!current) setReason("Cette recommandation n’est plus à jour.");
          await updateActiveTrip({ recommendation: null });
        }
        const location = await getForegroundLocation();
        if (!active) return;
        if (!location.granted) {
          setError("Autorisez la localisation pour rechercher une alternative.");
          return;
        }
        const result = await api.evaluateRecommendation({
          sessionId: activeTrip.sessionId,
          position: location.coordinate,
          destination: activeTrip.destination,
          currentRoute: activeTrip.route.geometry.coordinates,
        });
        if (!active) return;
        if (result.recommendation && !isRecommendationCurrent(result.recommendation)) {
          setRecommendation(null);
          setStaleRecommendation(true);
          setReason("Cette recommandation n’est plus à jour.");
          await updateActiveTrip({ recommendation: null });
          return;
        }
        setStaleRecommendation(false);
        setRecommendation(result.recommendation);
        setReason(result.reason);
        if (result.recommendation) await updateActiveTrip({ recommendation: result.recommendation });
      } catch (cause) {
        if (active) setError(cause instanceof ApiError ? cause.message : "Le recalcul de l’itinéraire a échoué.");
      } finally {
        if (active) setLoading(false);
      }
    };
    reload.current = () => void load();
    reload.current();
    return () => {
      active = false;
      reload.current = null;
    };
  }, []));

  const decide = async (decision: "ACCEPTEE" | "IGNOREE") => {
    if (!recommendation || !trip) {
      router.replace("/navigation");
      return;
    }
    if (!isRecommendationCurrent(recommendation, now)) {
      setRecommendation(null);
      setStaleRecommendation(true);
      setReason("Cette recommandation n’est plus à jour.");
      try {
        await updateActiveTrip({ recommendation: null });
      } catch (cause) {
        setError(cause instanceof Error
          ? cause.message
          : "La recommandation expirée n’a pas pu être retirée du trajet.");
      }
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const result = await api.decideRecommendation(recommendation.id, decision);
      if (decision === "ACCEPTEE") {
        await updateActiveTrip({
          route: toRouteOption(result.recommendation),
          recommendation: null,
          stepIndex: 0,
        });
      } else {
        await updateActiveTrip({ recommendation: null });
      }
      router.replace("/navigation");
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Votre choix n’a pas pu être enregistré.");
    } finally {
      setSaving(false);
    }
  };

  const activeRoute = recommendation ? toRouteOption(recommendation) : null;
  const center = trip?.origin ?? { lat: -18.8792, lon: 47.5079 };

  return (
    <AppScreen>
      <AppHeader title="Options d’itinéraire" back />
      <OpenFreeMapMapProvider center={center} route={activeRoute?.geometry.coordinates} variant="reroute" height={260} />
      <View style={styles.content}>
        {loading ? <AppText variant="muted">Recherche d’une alternative…</AppText> : null}
        {error ? <AppBanner tone="danger" title="Recalcul indisponible" message={error} /> : null}
        {!loading && recommendation && isRecommendationCurrent(recommendation, now) ? (
          <AppCard>
            <AppPill tone="success">ALTERNATIVE DISPONIBLE</AppPill>
            <AppText variant="heading">Un trajet alternatif est proposé</AppText>
            <View style={styles.row}>
              <Metric value={formatDuration(recommendation.proposedRoute.durationSeconds)} label="Temps estimé" />
              <Metric value={formatDistance(recommendation.proposedRoute.distanceMeters)} label="Distance" />
              <Metric value={`−${formatDuration(recommendation.gainSeconds)}`} label="Gain estimé" />
            </View>
            <AppText variant="muted">{recommendationCopy(recommendation.motif)}</AppText>
            <AppText variant="muted">{formatRecommendationExpiry(recommendation)}</AppText>
            {recommendation.reasons.map((item) => (
              <AppText key={`${item.kind}-${item.label}`} variant="muted">{recommendationCopy(item.label)}</AppText>
            ))}
            <View style={styles.row}>
              <AppButton disabled={saving} variant="outline" onPress={() => void decide("IGNOREE")}>Ignorer</AppButton>
              <AppButton disabled={saving} onPress={() => void decide("ACCEPTEE")}>
                <ButtonLabel>{saving ? "Enregistrement…" : "Accepter l’alternative"}</ButtonLabel>
              </AppButton>
            </View>
          </AppCard>
        ) : !loading ? (
          <AppCard>
            <AppPill tone={staleRecommendation || Boolean(recommendation) ? "warning" : "neutral"}>
              {staleRecommendation || recommendation ? "RECOMMANDATION EXPIRÉE" : "AUCUNE ALTERNATIVE"}
            </AppPill>
            <AppText variant="title">{staleRecommendation || recommendation ? "Cette recommandation n’est plus à jour" : "Gardez l’itinéraire actuel"}</AppText>
            <AppText variant="muted">{reason ?? "Aucune recommandation n’est disponible pour le moment."}</AppText>
            {error ? <AppButton variant="outline" onPress={() => reload.current?.()}>Réessayer</AppButton> : null}
            <AppButton onPress={() => router.replace("/navigation")}><ButtonLabel>Reprendre la navigation</ButtonLabel></AppButton>
          </AppCard>
        ) : null}
      </View>
    </AppScreen>
  );
}

function Metric({ value, label }: { value: string; label: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.metric, { backgroundColor: colors.background }]}>
      <AppText style={{ fontFamily: typography.display, fontSize: 17 }}>{value}</AppText>
      <AppText variant="label">{label}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1, gap: spacing.md, padding: spacing.lg },
  row: { flexDirection: "row", gap: spacing.sm },
  metric: { borderRadius: 13, flex: 1, gap: 2, padding: 10 },
});
