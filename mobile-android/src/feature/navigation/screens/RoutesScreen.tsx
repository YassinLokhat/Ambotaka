import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { IconNavigation, IconRefresh, IconRoute } from "@tabler/icons-react-native";
import { AppButton, AppHeader, AppPill, AppScreen, AppText, ButtonLabel, EmptyState } from "@/src/core/ui";
import { spacing, typography, useTheme } from "@/src/core/theme";
import { getForegroundLocation, requestForegroundLocation } from "@/src/core/location/foregroundLocation";
import { ApiError, api, type Coordinate, type RouteOption } from "@/src/core/api";
import { TomTomMapProvider } from "@/src/feature/map/components/MapProvider";
import { beginTrip, getActiveTrip } from "@/src/feature/navigation/tripStore";

function coordinateFromParams(lat?: string, lon?: string): Coordinate | null {
  const parsedLat = Number(lat);
  const parsedLon = Number(lon);
  if (!lat || !lon || !Number.isFinite(parsedLat) || !Number.isFinite(parsedLon)) return null;
  if (parsedLat < -90 || parsedLat > 90 || parsedLon < -180 || parsedLon > 180) return null;
  return { lat: parsedLat, lon: parsedLon };
}

function formatDistance(meters: number): string {
  return meters >= 1000
    ? `${(meters / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} km`
    : `${Math.round(meters)} m`;
}

function formatDuration(seconds: number): string {
  return `${Math.max(1, Math.round(seconds / 60))} min`;
}

export default function RoutesScreen() {
  const params = useLocalSearchParams<{ place?: string; destinationLat?: string; destinationLon?: string; demo?: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const destination = useMemo(
    () => coordinateFromParams(params.destinationLat, params.destinationLon),
    [params.destinationLat, params.destinationLon],
  );
  const [origin, setOrigin] = useState<Coordinate | null>(null);
  const [originAccuracy, setOriginAccuracy] = useState<number | null>(null);
  const [routes, setRoutes] = useState<RouteOption[]>([]);
  const [selected, setSelected] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    let active = true;
    if (!destination) {
      return () => {
        active = false;
      };
    }

    const loadRoutes = async () => {
      setLoading(true);
      setError(null);
      try {
        const location = await getForegroundLocation();
        if (!active) return;
        if (!location.granted) {
          setOrigin(null);
          setError("Autorisez la localisation pour calculer un itinéraire depuis votre position.");
          return;
        }
        setOrigin(location.coordinate);
        setOriginAccuracy(location.accuracyMeters);
        const result = await api.searchRoutes(location.coordinate, destination, location.accuracyMeters ?? undefined);
        if (!active) return;
        setRoutes(result.routes);
        setSelected(0);
      } catch (cause: unknown) {
        if (active) {
          setRoutes([]);
          setError(cause instanceof ApiError ? cause.message : "Le calcul de l’itinéraire a échoué.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadRoutes();

    return () => {
      active = false;
    };
  }, [destination, retry]);

  const updatePosition = async () => {
    setLoading(true);
    setError(null);
    try {
      const location = await requestForegroundLocation();
      if (!location.granted) {
        setError("Autorisez la localisation pour calculer un itinéraire.");
        return;
      }
      if (!destination) {
        setError("Choisissez d’abord une destination.");
        return;
      }
      setOrigin(location.coordinate);
      setOriginAccuracy(location.accuracyMeters);
      const result = await api.searchRoutes(location.coordinate, destination, location.accuracyMeters ?? undefined);
      setRoutes(result.routes);
      setSelected(0);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Le calcul de l’itinéraire a échoué.");
    } finally {
      setLoading(false);
    }
  };

  const startNavigation = async () => {
    const route = routes[selected];
    if (!route || !origin || !destination) return;
    setStarting(true);
    try {
      const activeTrip = await getActiveTrip();
      if (activeTrip) {
        setError("Un trajet est déjà en cours. Reprenez-le ou terminez-le avant d’en démarrer un autre.");
        return;
      }
      await beginTrip({
        origin,
        originAccuracyMeters: originAccuracy,
        originName: "Ma position",
        destination,
        destinationName: params.place ?? "Destination",
        route,
      });
      router.replace("/navigation");
    } catch {
      setError("Impossible d’enregistrer le trajet sur cet appareil.");
    } finally {
      setStarting(false);
    }
  };

  const activeRoute = routes[selected];
  const failed = params.demo === "none" || params.demo === "error";
  const routeError = destination ? error : "Choisissez une destination dans les résultats de recherche.";
  const routeLoading = Boolean(destination && loading);
  const mapCenter = origin ?? destination ?? { lat: -18.8792, lon: 47.5079 };

  return (
    <AppScreen>
      <AppHeader title="Itinéraires" subtitle={`Vers ${params.place ?? "votre destination"}`} back />
      <TomTomMapProvider
        center={mapCenter}
        route={activeRoute?.geometry.coordinates}
        showPin={Boolean(origin)}
        variant="routes"
        height={240}
      />
      {failed || routeError || routeLoading || routes.length === 0 ? (
        <ScrollView contentContainerStyle={styles.failure}>
          <EmptyState
            title={routeLoading ? "Calcul de l’itinéraire…" : failed || routeError ? "Calcul impossible" : "Aucun itinéraire disponible"}
            message={routeLoading
              ? "Recherche des itinéraires disponibles."
              : routeError ?? "Le service n’a renvoyé aucun itinéraire pour cette destination."}
          />
          {!origin && destination ? (
            <AppButton onPress={() => void updatePosition()}><ButtonLabel>Autoriser la localisation</ButtonLabel></AppButton>
          ) : null}
          <AppButton variant="outline" onPress={() => router.push("/destination")}>Modifier la destination</AppButton>
          <AppButton onPress={() => setRetry((value) => value + 1)}>
            <View style={styles.buttonRow}><IconRefresh size={16} color={colors.onPrimary} /><ButtonLabel>Réessayer</ButtonLabel></View>
          </AppButton>
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.heading}>
            <AppText variant="title">Comparer les itinéraires</AppText>
            <AppPill>{routes.length} OPTION{routes.length > 1 ? "S" : ""}</AppPill>
          </View>
          {routes.map((route, index) => {
            const active = selected === index;
            const duration = route.estimatedDurationSeconds ?? route.durationSeconds;
            const statusText = route.dataInsufficient
              ? "Données insuffisantes · Durée indicative"
              : route.trafficDataMode === "AUCUNE"
                ? "Trafic non disponible"
                : route.estimationSource === "TRAFIC_RECENT"
                  ? "Estimation avec données de trafic"
                  : "Durée estimée";
            return (
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                key={route.id}
                onPress={() => setSelected(index)}
                style={[
                  styles.route,
                  {
                    backgroundColor: active ? colors.primarySoft : colors.surface,
                    borderColor: active ? colors.primary : colors.line,
                  },
                ]}
              >
                <View style={styles.routeTop}>
                  <AppText variant="title">{formatDuration(duration)}</AppText>
                  <AppText variant="muted" style={styles.flex}>{formatDistance(route.distanceMeters)}</AppText>
                  {route.recommended ? <AppPill tone="success">Recommandé</AppPill> : null}
                </View>
                <AppText style={{ fontFamily: typography.semibold }}>{statusText}</AppText>
                {route.explanation?.slice(0, 2).map((reason) => (
                  <AppText key={reason} variant="muted">{reason}</AppText>
                ))}
              </Pressable>
            );
          })}
          <AppButton disabled={starting} onPress={() => void startNavigation()}>
            <View style={styles.buttonRow}>
              <IconNavigation size={17} color={colors.onPrimary} />
              <ButtonLabel>{starting ? "Préparation…" : "Démarrer la navigation"}</ButtonLabel>
            </View>
          </AppButton>
          {__DEV__ ? (
            <AppButton variant="quiet" onPress={() => router.push("/navigation-interrupted")}>
              <View style={styles.buttonRow}>
                <IconRoute size={17} color={colors.primary} />
                <AppText style={{ color: colors.primary, fontFamily: typography.semibold }}>Voir l’état de navigation interrompue</AppText>
              </View>
            </AppButton>
          ) : null}
        </ScrollView>
      )}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md, padding: spacing.lg },
  failure: { flexGrow: 1, justifyContent: "center", gap: spacing.sm, padding: spacing.lg },
  heading: { alignItems: "center", flexDirection: "row", gap: spacing.sm, justifyContent: "space-between" },
  route: { borderRadius: 14, borderWidth: 1.5, gap: 5, padding: 12 },
  routeTop: { alignItems: "center", flexDirection: "row", gap: spacing.sm },
  flex: { flex: 1 },
  buttonRow: { alignItems: "center", flexDirection: "row", gap: 8 },
});
