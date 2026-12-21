import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { IconAlertTriangle } from "@tabler/icons-react-native";
import { AppBanner, AppButton, AppHeader, AppScreen, AppText, ButtonLabel } from "@/src/core/ui";
import { spacing, useTheme } from "@/src/core/theme";
import { finishTrip, getActiveTrip, type ActiveTrip } from "@/src/feature/navigation/tripStore";
import { TomTomMapProvider } from "@/src/feature/map/components/MapProvider";

export default function NavigationInterruptedScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [trip, setTrip] = useState<ActiveTrip | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const activeTrip = await getActiveTrip();
        if (active) setTrip(activeTrip);
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "Le trajet actif n’a pas pu être chargé.");
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  const endTrip = async (newRoute: boolean) => {
    setBusy(true);
    setError(null);
    try {
      const summary = await finishTrip("INTERROMPU");
      if (!summary) {
        setError("Aucun trajet actif n’a été trouvé.");
        return;
      }
      if (newRoute) {
        router.replace("/destination");
      } else {
        router.replace({ pathname: "/trip-summary", params: { tripId: summary.id } });
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Le trajet n’a pas pu être arrêté.");
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <AppScreen><View style={styles.center}><AppText variant="muted">Vérification du trajet…</AppText></View></AppScreen>;
  }

  return (
    <AppScreen>
      <AppHeader title="Navigation interrompue" back />
      {trip ? (
        <TomTomMapProvider center={trip.origin} route={trip.route.geometry.coordinates} variant="interrupted" height={320} />
      ) : null}
      <View style={styles.content}>
        <AppBanner
          tone="warning"
          title={trip ? "Guidage en pause" : "Aucun trajet actif"}
          message={trip
            ? "Les instructions de manœuvre sont suspendues. Reprenez le guidage pour actualiser votre position."
            : error ?? "Aucun trajet actif n’est disponible. Vous pouvez préparer un nouvel itinéraire."}
        />
        <View style={styles.icon}>
          <IconAlertTriangle size={23} color={colors.warning} />
        </View>
        {error && trip ? <AppBanner tone="danger" title="Action impossible" message={error} /> : null}
        {trip ? (
          <>
            <AppButton onPress={() => router.back()}><ButtonLabel>Reprendre le guidage</ButtonLabel></AppButton>
            <AppButton disabled={busy} variant="outline" onPress={() => void endTrip(false)}>
              {busy ? "Finalisation…" : "Terminer ce trajet"}
            </AppButton>
            <AppButton disabled={busy} variant="quiet" onPress={() => void endTrip(true)}>Préparer un nouvel itinéraire</AppButton>
          </>
        ) : (
          <>
            <AppButton onPress={() => router.replace("/destination")}><ButtonLabel>Nouvel itinéraire</ButtonLabel></AppButton>
            <AppButton variant="outline" onPress={() => router.replace("/(tabs)/map")}>Retour à la carte</AppButton>
          </>
        )}
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1, gap: spacing.md, padding: spacing.lg },
  center: { flex: 1, justifyContent: "center", padding: spacing.xl },
  icon: { alignItems: "center", alignSelf: "center", borderRadius: 16, height: 48, justifyContent: "center", width: 48 },
});
