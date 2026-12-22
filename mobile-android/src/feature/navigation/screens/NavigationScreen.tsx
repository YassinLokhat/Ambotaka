import { useCallback, useRef, useState } from "react";
import * as Crypto from "expo-crypto";
import * as Location from "expo-location";
import { useFocusEffect, useRouter } from "expo-router";
import { Alert, BackHandler, Pressable, StyleSheet, View } from "react-native";
import { IconArrowUp, IconCornerUpLeft, IconCornerUpRight, IconCurrentLocation, IconRefresh, IconRotateClockwise2 } from "@tabler/icons-react-native";
import { AppBanner, AppButton, AppCard, AppHeader, AppPill, AppScreen, AppText, ButtonLabel } from "@/src/core/ui";
import { spacing, typography, useTheme } from "@/src/core/theme";
import { ApiError, api, type Coordinate, type Recommendation } from "@/src/core/api";
import { getActiveTrip, updateActiveTrip, finishTrip, type ActiveTrip, type TripSummary } from "@/src/feature/navigation/tripStore";
import { requestForegroundLocation } from "@/src/core/location/foregroundLocation";
import { OpenFreeMapMapProvider } from "@/src/feature/map/components/MapProvider";
import { isRecommendationCurrent } from "@/src/feature/navigation/recommendationUtils";
import { recordNotification } from "@/src/feature/notifications/notificationStore";
import { useNetworkStatus } from "@/src/core/network/useNetworkStatus";

const OBSERVATION_INTERVAL_MS = 30_000;
const RECOMMENDATION_INTERVAL_MS = 90_000;
const ARRIVAL_RADIUS_METERS = 35;
const STEP_RADIUS_METERS = 45;

function notifyTrip(summary: TripSummary, status: "TERMINE" | "INTERROMPU" | "EXPIRE"): void {
  void recordNotification({
    eventKey: `trip-finished:${summary.id}`,
    category: "NAVIGATION",
    title: status === "TERMINE" ? "Trajet terminé" : status === "EXPIRE" ? "Trajet expiré" : "Navigation interrompue",
    message: status === "TERMINE"
      ? `Votre trajet vers ${summary.destinationName} est enregistré dans l’historique.`
      : `Le résumé de votre trajet vers ${summary.destinationName} est disponible.`,
    target: { screen: "trip", tripId: summary.id },
  }).catch((cause: unknown) => {
    console.error("Impossible d’enregistrer la notification du trajet.", cause);
  });
}

function distanceMeters(from: Coordinate, to: Coordinate): number {
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const latDelta = radians(to.lat - from.lat);
  const lonDelta = radians(to.lon - from.lon);
  const value = Math.sin(latDelta / 2) ** 2
    + Math.cos(radians(from.lat)) * Math.cos(radians(to.lat)) * Math.sin(lonDelta / 2) ** 2;
  return 6_371_000 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

function formatDistance(meters: number | null): string {
  if (meters === null || !Number.isFinite(meters)) return "Données insuffisantes";
  return meters >= 1000
    ? `${(meters / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} km`
    : `${Math.max(0, Math.round(meters))} m`;
}

function formatDuration(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds)) return "Données insuffisantes";
  return `${Math.max(0, Math.round(seconds / 60))} min`;
}

export default function NavigationScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { isOffline } = useNetworkStatus();
  const [trip, setTrip] = useState<ActiveTrip | null>(null);
  const [position, setPosition] = useState<Coordinate | null>(null);
  const [positionAccuracy, setPositionAccuracy] = useState<number | null>(null);
  const [recommendation, setRecommendation] = useState<Recommendation | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [positionError, setPositionError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [trackingRetry, setTrackingRetry] = useState(0);
  const finished = useRef(false);

  useFocusEffect(useCallback(() => {
    let active = true;
    let subscription: Location.LocationSubscription | null = null;
    let activeTripState: ActiveTrip | null = null;
    const clock = setInterval(() => setCurrentTime(Date.now()), 15_000);
    let consentGranted = false;
    let lastObservationAt = 0;
    let lastRecommendationAt = 0;

    const stop = () => subscription?.remove();
    const finish = async (status: "TERMINE" | "INTERROMPU") => {
      if (finished.current) return;
      finished.current = true;
      setBusy(true);
      try {
        const summary = await finishTrip(status);
        if (!summary) {
          setMessage("Aucun trajet actif n’a été trouvé.");
          finished.current = false;
          return;
        }
        notifyTrip(summary, status);
        router.replace({ pathname: "/trip-summary", params: { tripId: summary.id } });
      } catch (cause) {
        setMessage(cause instanceof Error ? cause.message : "Le résumé du trajet n’a pas pu être enregistré.");
        finished.current = false;
      } finally {
        if (active) setBusy(false);
      }
    };
    const backSubscription = BackHandler.addEventListener("hardwareBackPress", () => {
      Alert.alert(
        "Terminer le trajet ?",
        "La navigation sera arrêtée et le résumé de votre trajet sera enregistré.",
        [
          { text: "Continuer", style: "cancel" },
          { text: "Terminer", style: "destructive", onPress: () => void finish("TERMINE") },
        ],
      );
      return true;
    });

    const onPosition = async (location: Location.LocationObject) => {
      if (!active) return;
      const activeTrip = activeTripState;
      if (!activeTrip) return;
      const current: Coordinate = { lat: location.coords.latitude, lon: location.coords.longitude };
      setPosition(current);
      setPositionAccuracy(location.coords.accuracy);
      setCurrentTime(location.timestamp);

      const remainingDistance = distanceMeters(current, activeTrip.destination);
      if (remainingDistance <= ARRIVAL_RADIUS_METERS) {
        await finish("TERMINE");
        return;
      }

      const steps = activeTrip.route.steps ?? [];
      const step = steps[activeTrip.stepIndex];
      if (step) {
        const stepCoordinate = { lat: step.location[1], lon: step.location[0] };
        if (distanceMeters(current, stepCoordinate) <= STEP_RADIUS_METERS && activeTrip.stepIndex < steps.length - 1) {
          const nextStepIndex = activeTrip.stepIndex + 1;
          const updatedTrip = { ...activeTrip, stepIndex: nextStepIndex };
          activeTripState = updatedTrip;
          setTrip(updatedTrip);
          try {
            await updateActiveTrip({ stepIndex: nextStepIndex });
          } catch (cause) {
            setMessage(cause instanceof Error ? cause.message : "La progression du trajet n’a pas pu être enregistrée.");
          }
        }
      }

      const now = Date.now();
      const accuracy = location.coords.accuracy;
      const speed = Math.max(0, location.coords.speed ?? 0);
      if (
        consentGranted
        && accuracy !== null
        && Number.isFinite(accuracy)
        && accuracy <= 30
        && Number.isFinite(speed)
        && speed <= 45
        && now - lastObservationAt >= OBSERVATION_INTERVAL_MS
      ) {
        lastObservationAt = now;
        const observation = {
          clientObsId: Crypto.randomUUID(),
          observedAt: new Date(location.timestamp).toISOString(),
          lat: current.lat,
          lon: current.lon,
          accuracyMeters: accuracy,
          speedMps: speed,
          ...(location.coords.heading !== null ? { headingDeg: location.coords.heading } : {}),
        };
        void api.postObservations([observation]).then((result) => {
          if (active && result.rejected.length > 0) {
            setMessage("Une observation de trafic n’a pas été retenue par le serveur.");
          }
        }).catch((cause: unknown) => {
          if (active) setMessage(cause instanceof ApiError ? cause.message : "L’observation de trafic n’a pas pu être transmise.");
        });
      }

      if (now - lastRecommendationAt >= RECOMMENDATION_INTERVAL_MS) {
        lastRecommendationAt = now;
        void api.evaluateRecommendation({
          sessionId: activeTrip.sessionId,
          position: current,
          destination: activeTrip.destination,
          currentRoute: activeTrip.route.geometry.coordinates,
        }).then((result) => {
          if (active && result.recommendation && isRecommendationCurrent(result.recommendation)) {
            setRecommendation(result.recommendation);
            activeTripState = { ...activeTrip, recommendation: result.recommendation };
            void recordNotification({
              eventKey: `recommendation:${result.recommendation.id}`,
              category: "RECOMMENDATION",
              title: "Itinéraire alternatif disponible",
              message: "Une alternative est proposée pendant votre navigation.",
              target: { screen: "reroute" },
            }).catch((cause: unknown) => {
              if (active) setMessage(cause instanceof Error
                ? `Une alternative est disponible, mais sa notification n’a pas été sauvegardée : ${cause.message}`
                : "Une alternative est disponible, mais sa notification n’a pas été sauvegardée.");
            });
            void updateActiveTrip({ recommendation: result.recommendation }).catch((cause: unknown) => {
              if (active) setMessage(cause instanceof Error ? cause.message : "La recommandation n’a pas pu être enregistrée.");
            });
          } else if (active && result.recommendation) {
            setMessage("Cette recommandation n’est plus à jour.");
          }
        }).catch((cause: unknown) => {
          if (active) setMessage(cause instanceof ApiError ? cause.message : "Les recommandations ne sont pas disponibles.");
        });
      }
    };

    const start = async () => {
      setLoading(true);
      setMessage(null);
      setPositionError(null);
      try {
        const activeTrip = await getActiveTrip();
        if (!active) return;
        if (!activeTrip) {
          setTrip(null);
          setMessage("Aucun trajet actif n’a été trouvé. Choisissez un itinéraire pour commencer.");
          return;
        }
        setTrip(activeTrip);
        if (activeTrip.recommendation && isRecommendationCurrent(activeTrip.recommendation)) {
          setRecommendation(activeTrip.recommendation);
        } else {
          setRecommendation(null);
          if (activeTrip.recommendation) {
            setMessage("Cette recommandation n’est plus à jour.");
            await updateActiveTrip({ recommendation: null });
          }
        }
        activeTripState = activeTrip;
        finished.current = false;
        setCurrentTime(Date.now());

        try {
          const consent = await api.getStatisticsConsent();
          consentGranted = consent.statistics.granted === true;
        } catch (cause) {
          consentGranted = false;
          if (active) {
            setMessage(cause instanceof ApiError
              ? "Le consentement statistique n’a pas pu être vérifié. Aucune observation ne sera envoyée."
              : "Le consentement statistique est indisponible. Aucune observation ne sera envoyée.");
          }
        }

        if (trackingRetry > 0) {
          const permission = await requestForegroundLocation();
          if (!permission.granted) {
            setPositionError("Autorisation GPS refusée. Les instructions calculées restent consultables, sans suivi de position.");
            return;
          }
          setPosition(permission.coordinate);
          setPositionAccuracy(permission.accuracyMeters);
        } else {
          const permission = await Location.getForegroundPermissionsAsync();
          if (!permission.granted) {
            setPositionError("Autorisation GPS indisponible. Les instructions calculées restent consultables, sans suivi de position.");
            return;
          }
        }
        subscription = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.Balanced,
            distanceInterval: 10,
            timeInterval: 5000,
          },
          (location) => void onPosition(location),
        );
      } catch (cause) {
        if (active) setMessage(cause instanceof Error ? cause.message : "La navigation n’a pas pu être démarrée.");
      } finally {
        if (active) setLoading(false);
      }
    };

    void start();
    return () => {
      active = false;
      backSubscription.remove();
      clearInterval(clock);
      stop();
    };
  }, [router, trackingRetry]));

  const stopNavigation = async () => {
    if (finished.current) return;
    finished.current = true;
    setBusy(true);
    try {
      const summary = await finishTrip("TERMINE");
      if (!summary) {
        setMessage("Aucun trajet actif n’a été trouvé.");
        finished.current = false;
        return;
      }
      notifyTrip(summary, "TERMINE");
      router.replace({ pathname: "/trip-summary", params: { tripId: summary.id } });
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : "Le trajet n’a pas pu être terminé.");
      finished.current = false;
    } finally {
      setBusy(false);
    }
  };

  const confirmStopNavigation = () => {
    Alert.alert(
      "Terminer le trajet ?",
      "La navigation sera arrêtée et le résumé de votre trajet sera enregistré.",
      [
        { text: "Continuer", style: "cancel" },
        { text: "Terminer", style: "destructive", onPress: () => void stopNavigation() },
      ],
    );
  };

  const requestLocationAgain = () => {
    setPositionError(null);
    setTrackingRetry((value) => value + 1);
  };

  if (loading) {
    return <AppScreen><View style={styles.center}><AppText variant="muted">Préparation de la navigation…</AppText></View></AppScreen>;
  }
  if (!trip) {
    return (
      <AppScreen>
        <AppHeader title="Navigation" back />
        <View style={styles.center}>
          <AppBanner tone="warning" title="Navigation indisponible" message={message ?? "Aucun trajet actif n’a été trouvé."} />
          <AppButton onPress={() => router.replace("/destination")}><ButtonLabel>Choisir un itinéraire</ButtonLabel></AppButton>
          <AppButton variant="outline" onPress={() => router.replace("/(tabs)/map")}>Retour à la carte</AppButton>
        </View>
      </AppScreen>
    );
  }

  const steps = trip.route.steps ?? [];
  const step = steps[trip.stepIndex];
  const maneuverDistance = step ? step.distanceMeters : null;
  const totalDuration = trip.route.estimatedDurationSeconds ?? trip.route.durationSeconds;
  const elapsedDuration = currentTime === 0
    ? 0
    : Math.max(0, Math.floor((currentTime - Date.parse(trip.startedAt)) / 1000));
  const remainingDuration = Number.isFinite(totalDuration) ? Math.max(0, totalDuration - elapsedDuration) : null;
  const remainingDistance = trip.route.steps?.length
    ? trip.route.steps.slice(trip.stepIndex).reduce((total, item) => total + item.distanceMeters, 0)
    : null;
  const mapCenter = position ?? trip.origin;
  const gpsImprecise = positionAccuracy !== null && positionAccuracy > 100;
  const recommendationIsCurrent = recommendation !== null
    && currentTime > 0
    && isRecommendationCurrent(recommendation, currentTime);
  const arrivalTime = remainingDuration !== null && remainingDuration > 0 && currentTime > 0
    ? new Date(currentTime + remainingDuration * 1000).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })
    : "Données insuffisantes";

  return (
    <AppScreen style={styles.screen}>
      <AppHeader title="Navigation" subtitle={`Vers ${trip.destinationName}`} />
      {step ? (
        <View style={[styles.maneuver, { backgroundColor: colors.nightSurface }]}>
          <ManeuverIcon instruction={step.instruction} color={colors.nightText} />
          <View style={styles.maneuverCopy}>
            <AppText style={[styles.distance, { color: colors.nightText }]}>{formatDistance(maneuverDistance)}</AppText>
            <AppText style={[styles.maneuverTitle, { color: colors.nightText }]}>{step.instruction}</AppText>
            <AppText style={{ color: colors.nightMuted, fontSize: 11 }}>Instruction calculée pour votre itinéraire</AppText>
          </View>
        </View>
      ) : (
        <AppBanner tone="warning" title="Guidage indisponible" message="Aucune instruction de manœuvre n’a été fournie pour cet itinéraire." />
      )}
      <View style={styles.mapContainer}>
        <OpenFreeMapMapProvider
          center={mapCenter}
          route={trip.route.geometry.coordinates}
          variant="navigation"
          showPin={Boolean(position)}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Recentrer la carte sur ma position"
          onPress={requestLocationAgain}
          style={[styles.recenter, { backgroundColor: colors.surface }]}
        >
          <IconCurrentLocation size={21} color={colors.primary} />
        </Pressable>
      </View>
      {positionError ? (
        <AppBanner title="Suivi GPS indisponible" message={positionError} />
      ) : gpsImprecise ? (
        <AppBanner tone="warning" title="GPS imprécis" message="Votre position est imprécise. Le guidage peut être moins fiable." />
      ) : null}
      {isOffline ? (
        <AppBanner title="Connexion indisponible" message="Certaines informations de trafic peuvent ne pas être actualisées." />
      ) : null}
      {message ? <AppBanner tone="warning" title="Information de navigation" message={message} /> : null}
      {recommendationIsCurrent ? (
        <AppCard style={styles.alternative}>
          <AppPill tone="success">ALTERNATIVE DISPONIBLE</AppPill>
          <AppText variant="muted">
            Gain estimé : {formatDuration(recommendation.gainSeconds)} · {formatDistance(recommendation.proposedRoute.distanceMeters)}
          </AppText>
          <AppButton onPress={() => router.push(`/reroute?recommendationId=${encodeURIComponent(recommendation.id)}`)}>
            <ButtonLabel>Comparer l’alternative</ButtonLabel>
          </AppButton>
        </AppCard>
      ) : null}
      {recommendation && !recommendationIsCurrent ? (
        <AppBanner tone="warning" title="Recommandation expirée" message="Cette recommandation n’est plus à jour." />
      ) : null}
      <View style={styles.metrics}>
        <Metric value={formatDuration(remainingDuration ?? null)} label="Temps estimé restant" />
        <Metric value={arrivalTime} label="Heure d’arrivée estimée" />
        <Metric value={formatDistance(remainingDistance)} label="Distance restante" />
      </View>
      <View style={styles.row}>
        <AppButton variant="outline" onPress={() => router.push("/reroute")}>Options d’itinéraire</AppButton>
        <AppButton disabled={busy} variant="danger" onPress={confirmStopNavigation}>
          <ButtonLabel tone="danger">{busy ? "Finalisation…" : "Terminer"}</ButtonLabel>
        </AppButton>
      </View>
      {positionError ? <AppButton variant="outline" onPress={() => void requestLocationAgain()}><View style={styles.buttonRow}><IconRefresh size={16} color={colors.primary} /><AppText style={{ color: colors.primary, fontFamily: typography.semibold }}>Réessayer le GPS</AppText></View></AppButton> : null}
    </AppScreen>
  );
}

function Metric({ value, label }: { value: string; label: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.metric, { backgroundColor: colors.surface }]}>
      <AppText variant="title">{value}</AppText>
      <AppText variant="label">{label}</AppText>
    </View>
  );
}

function ManeuverIcon({ instruction, color }: { instruction: string; color: string }) {
  const normalized = instruction.toLocaleLowerCase("fr");
  if (normalized.includes("demi-tour") || normalized.includes("faites demi-tour")) {
    return <IconRotateClockwise2 size={37} color={color} />;
  }
  if (normalized.includes("gauche")) return <IconCornerUpLeft size={37} color={color} />;
  if (normalized.includes("droite")) return <IconCornerUpRight size={37} color={color} />;
  return <IconArrowUp size={37} color={color} />;
}

const styles = StyleSheet.create({
  screen: { gap: spacing.sm, paddingHorizontal: spacing.md, paddingBottom: spacing.md },
  center: { flex: 1, gap: spacing.md, justifyContent: "center", padding: spacing.xl },
  maneuver: { alignItems: "center", borderRadius: 17, flexDirection: "row", gap: 13, padding: 14 },
  mapContainer: { flex: 1, minHeight: 180, position: "relative" },
  recenter: {
    alignItems: "center",
    borderRadius: 12,
    elevation: 3,
    height: 48,
    justifyContent: "center",
    position: "absolute",
    right: 12,
    top: 12,
    width: 48,
  },
  maneuverCopy: { flex: 1, gap: 1 },
  distance: { fontFamily: typography.display, fontSize: 32, lineHeight: 40 },
  maneuverTitle: { fontFamily: typography.semibold, fontSize: 15 },
  alternative: { gap: 4, padding: spacing.sm },
  metrics: { flexDirection: "row", gap: spacing.xs },
  metric: { borderRadius: 13, flex: 1, gap: 2, minWidth: 0, padding: 8 },
  row: { flexDirection: "row", gap: spacing.sm },
  buttonRow: { alignItems: "center", flexDirection: "row", gap: spacing.sm, justifyContent: "center" },
});
