import { useEffect, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Linking, Pressable, StyleSheet, View } from "react-native";
import { IconCurrentLocation, IconWifiOff } from "@tabler/icons-react-native";
import { AppBanner, AppButton, AppHeader, AppScreen, AppText, ButtonLabel } from "@/src/core/ui";
import { spacing, typography, useTheme } from "@/src/core/theme";
import { useNetworkStatus } from "@/src/core/network/useNetworkStatus";
import { getForegroundLocation } from "@/src/core/location/foregroundLocation";
import { OpenFreeMapMapProvider } from "@/src/feature/map/components/MapProvider";

export default function ReportLocationScreen() {
  const params = useLocalSearchParams<{ demo?: string; category?: string; description?: string; severity?: string; lat?: string; lon?: string }>();
  const router = useRouter();
  const { isOffline } = useNetworkStatus();
  const { colors } = useTheme();
  const mode = params.demo ?? (isOffline ? "unavailable" : "normal");
  const unavailable = mode === "unavailable";
  const [selected, setSelected] = useState<{ lat: number; lon: number } | null>(() => {
    const lat = Number(params.lat);
    const lon = Number(params.lon);
    return params.lat && params.lon && Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : null;
  });
  const [hasGpsPosition, setHasGpsPosition] = useState(params.demo === "approx" && Boolean(params.lat && params.lon));
  const [locationError, setLocationError] = useState<string | null>(null);

  useEffect(() => {
    if (selected || mode === "denied") return;
    let active = true;
    void getForegroundLocation()
      .then((result) => {
        if (active && result.granted) {
          setSelected(result.coordinate);
          setHasGpsPosition(true);
        } else if (active) {
          setLocationError("Autorisation GPS non accordée. Touchez la carte pour choisir un emplacement.");
        }
      })
      .catch(() => {
        if (active) setLocationError("Position actuelle indisponible. Touchez la carte pour choisir un emplacement.");
      });
    return () => {
      active = false;
    };
  }, [mode, selected]);

  const confirm = () => {
    if (!selected) return;
    router.replace({
      pathname: "/report",
      params: {
        category: params.category,
        description: params.description,
        severity: params.severity,
        location: hasGpsPosition ? "Ma position" : "Position sélectionnée sur la carte",
        lat: String(selected.lat),
        lon: String(selected.lon),
      },
    });
  };
  const center = selected ?? { lat: -18.8792, lon: 47.5079 };

  return (
    <AppScreen>
      <AppHeader title="Choisir la position" back />
      <View style={styles.content}>
        {mode === "denied" ? (
          <AppBanner title="Autorisation GPS refusée" message="Vous pouvez placer le repère sur la carte ou ouvrir les réglages Android." />
        ) : null}
        {mode === "approx" ? (
          <AppBanner title="Position approximative" message="Déplacez la carte pour préciser l’emplacement du signalement." />
        ) : null}
        {locationError ? <AppBanner tone="warning" title="Position indisponible" message={locationError} /> : null}
        {unavailable ? (
          <View style={styles.unavailable}>
            <IconWifiOff size={28} color={colors.primary} />
            <AppText variant="title">Carte indisponible</AppText>
            <AppText variant="muted" style={styles.center}>Reconnectez-vous pour choisir précisément l’emplacement. Les champs restent conservés.</AppText>
            <AppButton
              variant="outline"
              onPress={() => router.replace({ pathname: "/report-location", params: { ...params, demo: "normal" } })}
            >
              Réessayer
            </AppButton>
          </View>
        ) : (
          <>
            <AppText variant="muted">Déplacez la carte pour placer le repère.</AppText>
            <OpenFreeMapMapProvider
              center={center}
              height={mode === "normal" ? 420 : 350}
              onMapPress={(coordinate) => {
                setSelected(coordinate);
                setHasGpsPosition(false);
              }}
              showPin
              variant="reportPick"
            />
            <View style={[styles.selected, { backgroundColor: colors.surface, borderColor: colors.line }]}>
              <AppText variant="label">Position sélectionnée</AppText>
              <AppText style={{ fontFamily: typography.semibold }}>
                {selected ? hasGpsPosition ? "Ma position" : "Emplacement sur la carte" : "Touchez la carte pour choisir un emplacement"}
              </AppText>
            </View>
            {mode === "denied" ? (
              <Pressable accessibilityRole="button" onPress={() => void Linking.openSettings()} style={styles.settings}>
                <IconCurrentLocation size={17} color={colors.primary} />
                <AppText style={{ color: colors.primary, fontFamily: typography.semibold }}>Ouvrir les réglages Android</AppText>
              </Pressable>
            ) : null}
          </>
        )}
      </View>
      <View style={styles.footer}>
        <AppButton disabled={unavailable || !selected} onPress={confirm}>
          <View style={styles.buttonRow}>
            <ButtonLabel>Confirmer cette position</ButtonLabel>
          </View>
        </AppButton>
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1, gap: spacing.md, padding: spacing.xl },
  unavailable: { alignItems: "center", gap: spacing.md, justifyContent: "center", padding: spacing.xl },
  center: { textAlign: "center" },
  selected: { borderRadius: 15, borderWidth: 1, gap: 4, padding: 13 },
  settings: { alignItems: "center", flexDirection: "row", gap: 7, justifyContent: "center", minHeight: 44 },
  footer: { padding: spacing.xl },
  buttonRow: { flexDirection: "row", alignItems: "center" },
});
