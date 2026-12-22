import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { IconAlertTriangle } from "@tabler/icons-react-native";
import { AppBanner, AppButton, AppHeader, AppScreen, AppText, ButtonLabel } from "@/src/core/ui";
import { spacing, useTheme } from "@/src/core/theme";
import { canResumeTrip, finishTrip, getActiveTrip, type ActiveTrip } from "@/src/feature/navigation/tripStore";
import { OpenFreeMapMapProvider } from "@/src/feature/map/components/MapProvider";
import { recordNotification } from "@/src/feature/notifications/notificationStore";

export default function NavigationInterruptedScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [trip, setTrip] = useState<ActiveTrip | null>(null);
  const [canResume, setCanResume] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const activeTrip = await getActiveTrip();
        if (active) {
          setTrip(activeTrip);
          setCanResume(activeTrip ? canResumeTrip(activeTrip) : false);
        }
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
      const resumable = trip ? canResumeTrip(trip) : false;
      setCanResume(resumable);
      const summary = await finishTrip(resumable ? "INTERROMPU" : "EXPIRE");
      if (!summary) {
        setError("Aucun trajet actif n’a été trouvé.");
        return;
      }
      void recordNotification({
        eventKey: `trip-finished:${summary.id}`,
        category: "NAVIGATION",
        title: resumable ? "Navigation interrompue" : "Trajet expiré",
        message: resumable
          ? `Le résumé de votre trajet vers ${summary.destinationName} est disponible.`
          : `La période de reprise du trajet vers ${summary.destinationName} est dépassée.`,
        target: { screen: "trip", tripId: summary.id },
      }).catch((cause: unknown) => {
        console.error("Impossible d’enregistrer la notification du trajet.", cause);
      });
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

  const resumeTrip = () => {
    if (!trip || !canResumeTrip(trip)) {
      setCanResume(false);
      setError("La période de reprise de 24 heures est dépassée. Ce trajet ne peut plus être repris.");
      return;
    }
    router.replace("/navigation");
  };

  if (loading) {
    return <AppScreen><View style={styles.center}><AppText variant="muted">Vérification du trajet…</AppText></View></AppScreen>;
  }

  return (
    <AppScreen>
      <AppHeader title="Navigation interrompue" back />
      {trip ? (
        <OpenFreeMapMapProvider center={trip.origin} route={trip.route.geometry.coordinates} variant="interrupted" height={320} />
      ) : null}
      <View style={styles.content}>
        <AppBanner
          tone="warning"
          title={trip ? "Guidage en pause" : "Aucun trajet actif"}
          message={trip
            ? canResume
              ? "Les instructions de manœuvre sont suspendues. Reprenez le guidage pour actualiser votre position."
              : "La période de reprise de 24 heures est dépassée. Vous ne pouvez plus reprendre ce trajet."
            : error ?? "Aucun trajet actif n’est disponible. Vous pouvez préparer un nouvel itinéraire."}
        />
        <View style={styles.icon}>
          <IconAlertTriangle size={23} color={colors.warning} />
        </View>
        {error && trip ? <AppBanner tone="danger" title="Action impossible" message={error} /> : null}
        {trip ? (
          <>
            {canResume ? (
              <AppButton onPress={resumeTrip}><ButtonLabel>Reprendre le guidage</ButtonLabel></AppButton>
            ) : null}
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
