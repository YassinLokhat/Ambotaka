import { useState } from "react";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  IconAlertTriangle,
  IconBell,
  IconLayersSubtract,
  IconMapPin,
  IconMinus,
  IconPlus,
  IconRoute,
  IconSearch,
  IconTarget,
  IconUser,
} from "@tabler/icons-react-native";
import { AppBanner, AppPill, AppText } from "@/src/core/ui";
import { spacing, typography, useTheme } from "@/src/core/theme";
import { useNetworkStatus } from "@/src/core/network/useNetworkStatus";
import { TomTomMapProvider } from "@/src/feature/map/components/MapProvider";
import { useMapData } from "@/src/feature/map/useMapData";

export default function MapScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ demo?: string }>();
  const { isOffline } = useNetworkStatus();
  const { colors } = useTheme();
  const { center, traffic, incidents, message, loading, hasPosition, refresh } = useMapData();
  const [segmentExpanded, setSegmentExpanded] = useState(false);
  const [zoom, setZoom] = useState(14);
  const demo = params.demo;
  const banner = demo === "offline" || isOffline
    ? { title: "Hors connexion", message: "Le trafic en temps réel n’est pas disponible hors connexion.", status: "Trafic indisponible" }
    : demo === "nopos"
      ? { title: "Position indisponible", message: "Activez la localisation dans les réglages.", status: "Trafic en direct" }
      : demo === "notraffic"
        ? { title: "Trafic indisponible", message: "La carte reste consultable. Réessayez dans un instant.", status: "Carte standard" }
        : message
          ? { title: "Données indisponibles", message, status: loading ? "Actualisation…" : "Carte TomTom" }
          : null;
  const currentSegment = traffic[0];
  const mapStatus = banner?.status ?? (loading ? "Actualisation…" : currentSegment ? "Trafic en direct" : "Trafic non disponible");

  return (
    <SafeAreaView edges={["top"]} style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.top, { backgroundColor: colors.surface }]}>
        <View style={styles.brandRow}>
            <View style={[styles.brandIcon, { backgroundColor: colors.primary }]}>
            <IconRoute size={20} color={colors.onPrimary} />
          </View>
          <AppText style={styles.brand}>Ambotaka</AppText>
          <Pressable accessibilityRole="button" accessibilityLabel="Notifications" style={[styles.smallIcon, { backgroundColor: colors.primarySoft }]}>
            <IconBell size={20} color={colors.primary} />
            <View style={[styles.dot, { backgroundColor: colors.danger }]} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Profil" onPress={() => router.navigate("/(tabs)/profile")} style={[styles.smallIcon, { backgroundColor: colors.surfaceAlt }]}>
            <IconUser size={20} color={colors.text} />
          </Pressable>
        </View>
        <Pressable accessibilityRole="button" onPress={() => router.push("/destination")} style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.line }]}>
          <IconSearch size={20} color={colors.primary} />
          <AppText style={{ color: colors.muted, flex: 1, fontFamily: typography.semibold }}>Où souhaitez-vous aller ?</AppText>
        </Pressable>
        {banner ? <AppBanner title={banner.title} message={banner.message} /> : null}
      </View>
      <View style={styles.mapWrap}>
        <TomTomMapProvider
          center={center}
          incidents={incidents}
          showPin={hasPosition && !isOffline}
          traffic={traffic}
          variant="city"
          zoom={zoom}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Afficher les détails de circulation"
          onPress={() => setSegmentExpanded(true)}
          style={[styles.layerChip, { backgroundColor: colors.surface }]}
        >
          <IconLayersSubtract size={14} color={colors.primary} />
          <AppText style={styles.mapChipText}>{mapStatus}</AppText>
        </Pressable>
        <View style={styles.controls}>
          <MapControl label="Actualiser la carte" onPress={() => void refresh()}><IconTarget size={21} color={colors.primary} /></MapControl>
          <MapControl label="Zoom avant" onPress={() => setZoom((value) => Math.min(19, value + 1))}><IconPlus size={21} color={colors.text} /></MapControl>
          <MapControl label="Zoom arrière" onPress={() => setZoom((value) => Math.max(5, value - 1))}><IconMinus size={21} color={colors.text} /></MapControl>
        </View>
        {!segmentExpanded ? (
          <View style={[styles.legend, { backgroundColor: colors.surface }]}>
            <TrafficDot color={colors.success} label="Fluide" />
            <TrafficDot color={colors.warning} label="Ralenti" />
            <TrafficDot color={colors.danger} label="Dense" />
            <TrafficDot color={colors.muted} label="Inconnu" />
          </View>
        ) : null}
      </View>
      {segmentExpanded ? (
        <View style={[styles.segment, { backgroundColor: colors.surface }]}>
          <Pressable onPress={() => setSegmentExpanded(!segmentExpanded)} accessibilityRole="button" accessibilityLabel="Agrandir ou réduire">
            <View style={[styles.handle, { backgroundColor: colors.line }]} />
          </Pressable>
          <View style={styles.segmentRow}>
            <AppText variant="title" style={styles.segmentTitle}>{currentSegment?.name ?? "Trafic indisponible"}</AppText>
            <AppPill tone={currentSegment?.state === "FLUIDE" ? "success" : currentSegment?.state === "RALENTI" ? "warning" : "neutral"}>
              {currentSegment?.state ?? "INCONNU"}
            </AppPill>
          </View>
          <AppText variant="muted">
            {currentSegment
              ? `Mis à jour à ${new Date(currentSegment.computedAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`
              : "Aucune donnée de circulation disponible pour ce segment."}
          </AppText>
          {segmentExpanded ? (
            <>
              <View style={styles.stats}>
                <Metric value={currentSegment ? `${currentSegment.meanSpeedKph} km/h` : "—"} label="Vitesse estimée" />
                <Metric value={currentSegment ? String(currentSegment.sampleCount) : "—"} label="Observations" />
              </View>
              <AppText variant="muted">
                {currentSegment
                  ? `Confiance ${Math.round(currentSegment.confidence * 100)} % · ${currentSegment.simulated ? "Données simulées" : currentSegment.source}`
                  : "Données insuffisantes."}
              </AppText>
              {incidents.length ? (
                <>
                  <AppText variant="label">INCIDENTS À PROXIMITÉ</AppText>
                  {incidents.slice(0, 2).map((incident) => (
                    <Pressable key={incident.id} onPress={() => router.push(`/incident/${incident.id}`)} style={styles.incidentLink}>
                      <IconAlertTriangle size={20} color={colors.primary} />
                      <View style={styles.incidentCopy}>
                        <AppText style={{ fontFamily: typography.semibold }}>{incident.type.replaceAll("_", " ")}</AppText>
                        <AppText variant="muted">{incident.description ?? "Description indisponible."}</AppText>
                      </View>
                      <IconMapPin size={18} color={colors.muted} />
                    </Pressable>
                  ))}
                </>
              ) : null}
            </>
          ) : null}
        </View>
      ) : null}
      {__DEV__ ? (
        <Pressable accessibilityRole="button" onPress={() => router.push("/dev-states")} style={[styles.dev, { backgroundColor: colors.primary }]}>
          <AppText style={{ color: colors.onPrimary, fontFamily: typography.semibold, fontSize: 10 }}>ÉTATS</AppText>
        </Pressable>
      ) : null}
    </SafeAreaView>
  );
}

function MapControl({ label, children, onPress }: { label: string; children: ReactNode; onPress?: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[styles.mapControl, { backgroundColor: colors.surface }]}>
      {children}
    </Pressable>
  );
}

function TrafficDot({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.dotItem}>
      <View style={[styles.trafficDot, { backgroundColor: color }]} />
      <AppText style={styles.legendText}>{label}</AppText>
    </View>
  );
}

function Metric({ value, label }: { value: string; label: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.metric, { backgroundColor: colors.background }]}>
      <AppText variant="title">{value}</AppText>
      <AppText variant="label">{label}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  top: { gap: 8, paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.md },
  brandRow: { alignItems: "center", flexDirection: "row", gap: spacing.sm },
  brandIcon: { alignItems: "center", borderRadius: 13, height: 38, justifyContent: "center", width: 38 },
  brand: { flex: 1, fontFamily: typography.display, fontSize: 23 },
  smallIcon: { alignItems: "center", borderRadius: 13, height: 40, justifyContent: "center", width: 40 },
  dot: { borderRadius: 5, height: 8, position: "absolute", right: 6, top: 5, width: 8 },
  search: { alignItems: "center", borderRadius: 14, borderWidth: 1, flexDirection: "row", gap: 10, padding: 13 },
  mapWrap: { flex: 1, minHeight: 240, overflow: "hidden", position: "relative" },
  layerChip: { alignItems: "center", borderRadius: 12, flexDirection: "row", gap: 6, left: 14, padding: 9, position: "absolute", top: 14 },
  mapChipText: { fontFamily: typography.semibold, fontSize: 11 },
  controls: { gap: 7, position: "absolute", right: 14, top: 14 },
  mapControl: { alignItems: "center", borderRadius: 14, height: 44, justifyContent: "center", width: 44 },
  legend: { borderRadius: 12, bottom: 14, flexDirection: "row", gap: 10, left: 12, padding: 9, position: "absolute" },
  dotItem: { alignItems: "center", flexDirection: "row", gap: 4 },
  trafficDot: { borderRadius: 4, height: 7, width: 7 },
  legendText: { fontFamily: typography.semibold, fontSize: 9 },
  segment: { borderTopLeftRadius: 24, borderTopRightRadius: 24, gap: 8, paddingHorizontal: 18, paddingVertical: 12 },
  handle: { alignSelf: "center", borderRadius: 4, height: 4, marginBottom: 4, width: 34 },
  segmentRow: { alignItems: "center", flexDirection: "row", gap: 8 },
  segmentTitle: { flex: 1, fontSize: 16 },
  stats: { flexDirection: "row", gap: 8 },
  metric: { borderRadius: 12, flex: 1, gap: 2, padding: 10 },
  incidentLink: { alignItems: "center", backgroundColor: "transparent", flexDirection: "row", gap: 10, paddingVertical: 6 },
  incidentCopy: { flex: 1 },
  dev: { alignSelf: "flex-end", borderRadius: 14, bottom: 78, paddingHorizontal: 12, paddingVertical: 8, position: "absolute", right: 12 },
});
