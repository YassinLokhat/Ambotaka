import { useCallback, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import {
  IconAlertTriangle,
  IconBell,
  IconChevronDown,
  IconChevronUp,
  IconCurrentLocation,
  IconLayersSubtract,
  IconMapPin,
  IconMinus,
  IconPlus,
  IconSearch,
  IconUser,
  IconX,
} from "@tabler/icons-react-native";
import { AppBanner, AppPill, AppText } from "@/src/core/ui";
import { spacing, typography, useTheme } from "@/src/core/theme";
import { useNetworkStatus } from "@/src/core/network/useNetworkStatus";
import { OpenFreeMapMapProvider } from "@/src/feature/map/components/MapProvider";
import { useMapData } from "@/src/feature/map/useMapData";
import { countUnreadNotifications } from "@/src/feature/notifications/notificationStore";

type SegmentSheetLevel = "closed" | "collapsed" | "intermediate" | "expanded";

export default function MapScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ demo?: string }>();
  const { isOffline } = useNetworkStatus();
  const { colors } = useTheme();
  const { center, traffic, incidents, message, loading, hasPosition, positionAccuracyMeters, recenter } = useMapData();
  const [segmentLevel, setSegmentLevel] = useState<SegmentSheetLevel>("closed");
  const [selectedSegmentId, setSelectedSegmentId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(14);
  const [recenterKey, setRecenterKey] = useState(0);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [notificationError, setNotificationError] = useState<string | null>(null);

  useFocusEffect(useCallback(() => {
    let active = true;
    void countUnreadNotifications()
      .then((count) => {
        if (active) {
          setUnreadNotifications(count);
          setNotificationError(null);
        }
      })
      .catch((cause: unknown) => {
        if (active) setNotificationError(cause instanceof Error
          ? cause.message
          : "Le compteur de notifications n’a pas pu être chargé.");
      });
    return () => {
      active = false;
    };
  }, []));
  const demo = params.demo;
  const banner = demo === "offline" || isOffline
    ? { title: "Hors connexion", message: "Le trafic en temps réel n’est pas disponible hors connexion.", status: "Trafic indisponible" }
    : demo === "nopos"
      ? { title: "Position indisponible", message: "Activez la localisation dans les réglages.", status: "Trafic en direct" }
      : demo === "notraffic"
        ? { title: "Trafic indisponible", message: "La carte reste consultable. Réessayez dans un instant.", status: "Carte standard" }
        : message
          ? { title: "Données indisponibles", message, status: loading ? "Actualisation…" : "Carte OpenFreeMap" }
          : null;
  const currentTraffic = useMemo(() => {
    const severity = { INCONNU: 0, FLUIDE: 1, RALENTI: 2, CONGESTIONNE: 3 };
    const bySegment = new Map<string, (typeof traffic)[number]>();
    for (const segment of traffic) {
      const current = bySegment.get(segment.segmentId);
      if (!current || severity[segment.state] > severity[current.state]) {
        bySegment.set(segment.segmentId, segment);
      }
    }
    return [...bySegment.values()];
  }, [traffic]);
  const currentSegment = currentTraffic.find((segment) => segment.segmentId === selectedSegmentId)
    ?? currentTraffic[0];
  const mapStatus = banner?.status ?? (loading ? "Actualisation…" : currentSegment ? "Trafic en direct" : "Trafic non disponible");
  const openSegmentSheet = segmentLevel !== "closed";
  const advanceSegmentSheet = () => {
    setSegmentLevel((level) => level === "collapsed"
      ? "intermediate"
      : level === "intermediate"
        ? "expanded"
        : "collapsed");
  };

  return (
    <SafeAreaView edges={["top"]} style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.top, { backgroundColor: colors.surface }]}>
        <View style={styles.brandRow}>
          <Image
            accessibilityLabel="Logo Ambotaka"
            resizeMode="contain"
            source={require("../../../../assets/branding/ambotaka-logo.png")}
            style={styles.brandIcon}
          />
          <AppText style={styles.brand}>Ambotaka</AppText>
          <Pressable accessibilityRole="button" accessibilityLabel={unreadNotifications ? `Notifications, ${unreadNotifications} non lue${unreadNotifications > 1 ? "s" : ""}` : "Notifications"} onPress={() => router.push("/notifications")} style={[styles.smallIcon, { backgroundColor: colors.primarySoft }]}>
            <IconBell size={20} color={colors.primary} />
            {unreadNotifications > 0 ? (
              <View style={[styles.notificationBadge, { backgroundColor: colors.danger }]}>
                <AppText style={[styles.notificationBadgeText, { color: colors.onPrimary }]}>
                  {unreadNotifications > 9 ? "9+" : unreadNotifications}
                </AppText>
              </View>
            ) : null}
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
        {hasPosition && positionAccuracyMeters !== null && positionAccuracyMeters > 100 ? (
          <AppBanner title="Position approximative" message="Le GPS peut être moins précis dans cette zone." />
        ) : null}
        {notificationError ? <AppBanner tone="danger" title="Notifications indisponibles" message={notificationError} /> : null}
      </View>
      <View style={styles.mapWrap}>
        <OpenFreeMapMapProvider
          center={center}
          incidents={incidents}
          onIncidentPress={(incidentId) => router.push(`/incident/${incidentId}`)}
          onTrafficPress={(segmentId) => {
            setSelectedSegmentId(segmentId);
            setSegmentLevel("collapsed");
          }}
          positionAccuracyMeters={positionAccuracyMeters}
          recenterKey={recenterKey}
          showPin={hasPosition && !isOffline}
          traffic={currentTraffic}
          variant="city"
          zoom={zoom}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Afficher les détails de circulation"
          onPress={() => setSegmentLevel("collapsed")}
          style={[styles.layerChip, { backgroundColor: colors.surface }]}
        >
          <IconLayersSubtract size={14} color={colors.primary} />
          <AppText style={styles.mapChipText}>{mapStatus}</AppText>
        </Pressable>
        <View style={styles.controls}>
          <MapControl
            label="Recentrer sur ma position"
            onPress={() => {
              void recenter().then((positionAvailable) => {
                if (positionAvailable) setRecenterKey((value) => value + 1);
              });
            }}
          >
            <IconCurrentLocation size={21} color={colors.primary} />
          </MapControl>
          <MapControl label="Zoom avant" onPress={() => setZoom((value) => Math.min(19, value + 1))}><IconPlus size={21} color={colors.text} /></MapControl>
          <MapControl label="Zoom arrière" onPress={() => setZoom((value) => Math.max(5, value - 1))}><IconMinus size={21} color={colors.text} /></MapControl>
        </View>
        {!openSegmentSheet ? (
          <View style={[styles.legend, { backgroundColor: colors.surface }]}>
            <TrafficDot color={colors.trafficFree} label="Fluide" />
            <TrafficDot color={colors.trafficSlow} label="Ralenti" />
            <TrafficDot color={colors.trafficDense} label="Dense" />
            <TrafficDot color={colors.trafficUnknown} label="Inconnu" />
          </View>
        ) : null}
      </View>
      {openSegmentSheet ? (
        <View style={[styles.segment, { backgroundColor: colors.surface }]}>
          <View style={styles.sheetControls}>
            <Pressable
              onPress={advanceSegmentSheet}
              accessibilityRole="button"
              accessibilityLabel={segmentLevel === "collapsed"
                ? "Afficher les informations essentielles du segment"
                : segmentLevel === "intermediate"
                  ? "Afficher tous les détails du segment"
                  : "Réduire les détails du segment"}
              style={styles.sheetExpand}
            >
              {segmentLevel === "expanded"
                ? <IconChevronDown size={17} color={colors.muted} />
                : <IconChevronUp size={17} color={colors.muted} />}
              <View style={[styles.handle, { backgroundColor: colors.line }]} />
            </Pressable>
            <Pressable
              onPress={() => setSegmentLevel("closed")}
              accessibilityRole="button"
              accessibilityLabel="Fermer les détails du segment"
              style={styles.sheetClose}
            >
              <IconX size={18} color={colors.muted} />
            </Pressable>
          </View>
          <View style={styles.segmentRow}>
            <AppText variant="title" style={styles.segmentTitle}>{currentSegment?.name ?? "Trafic indisponible"}</AppText>
            <AppPill tone={currentSegment?.state === "FLUIDE" ? "success" : currentSegment?.state === "RALENTI" ? "warning" : currentSegment?.state === "CONGESTIONNE" ? "danger" : "neutral"}>
              {currentSegment?.state === "FLUIDE"
                ? "Fluide"
                : currentSegment?.state === "RALENTI"
                  ? "Ralenti"
                  : currentSegment?.state === "CONGESTIONNE"
                    ? "Dense"
                    : "Inconnu"}
            </AppPill>
          </View>
          <AppText variant="muted">
            {currentSegment
              ? `Mis à jour à ${new Date(currentSegment.computedAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`
              : "Aucune donnée de circulation disponible pour ce segment."}
          </AppText>
          {segmentLevel !== "collapsed" ? (
            <>
              <View style={styles.stats}>
                <Metric value={currentSegment ? `${currentSegment.meanSpeedKph} km/h` : "—"} label="Vitesse estimée" />
                <Metric value={currentSegment ? String(currentSegment.sampleCount) : "—"} label="Observations" />
              </View>
              {segmentLevel === "expanded" ? (
                <AppText variant="muted">
                  {currentSegment
                    ? `Confiance ${Math.round(currentSegment.confidence * 100)} % · Données disponibles`
                    : "Données insuffisantes."}
                </AppText>
              ) : null}
              {segmentLevel === "expanded" && incidents.length > 0 ? (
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
  brandIcon: { borderRadius: 13, height: 38, width: 38 },
  brand: { flex: 1, fontFamily: typography.display, fontSize: 23 },
  smallIcon: { alignItems: "center", borderRadius: 13, height: 44, justifyContent: "center", width: 44 },
  notificationBadge: { alignItems: "center", borderRadius: 8, minWidth: 16, paddingHorizontal: 3, position: "absolute", right: -3, top: -3 },
  notificationBadgeText: { fontFamily: typography.bold, fontSize: 8, lineHeight: 14 },
  search: { alignItems: "center", borderRadius: 14, borderWidth: 1, flexDirection: "row", gap: 10, padding: 13 },
  mapWrap: { flex: 1, minHeight: 240, overflow: "hidden", position: "relative" },
  layerChip: { alignItems: "center", borderRadius: 12, flexDirection: "row", gap: 6, left: 14, minHeight: 44, paddingHorizontal: 12, position: "absolute", top: 14 },
  mapChipText: { fontFamily: typography.semibold, fontSize: 11 },
  controls: { gap: 7, position: "absolute", right: 14, top: 14 },
  mapControl: { alignItems: "center", borderRadius: 14, height: 44, justifyContent: "center", width: 44 },
  legend: { borderRadius: 12, bottom: 14, flexDirection: "row", gap: 10, left: 12, padding: 9, position: "absolute" },
  dotItem: { alignItems: "center", flexDirection: "row", gap: 4 },
  trafficDot: { borderRadius: 4, height: 7, width: 7 },
  legendText: { fontFamily: typography.semibold, fontSize: 9 },
  segment: { borderTopLeftRadius: 24, borderTopRightRadius: 24, gap: 8, paddingHorizontal: 18, paddingVertical: 12 },
  sheetControls: { alignItems: "center", flexDirection: "row", justifyContent: "space-between" },
  sheetExpand: { alignItems: "center", flexDirection: "row", gap: 8, minHeight: 44, minWidth: 44 },
  sheetClose: { alignItems: "center", height: 44, justifyContent: "center", width: 44 },
  handle: { alignSelf: "center", borderRadius: 4, height: 4, marginBottom: 4, width: 34 },
  segmentRow: { alignItems: "center", flexDirection: "row", gap: 8 },
  segmentTitle: { flex: 1, fontSize: 16 },
  stats: { flexDirection: "row", gap: 8 },
  metric: { borderRadius: 12, flex: 1, gap: 2, padding: 10 },
  incidentLink: { alignItems: "center", backgroundColor: "transparent", flexDirection: "row", gap: 10, paddingVertical: 6 },
  incidentCopy: { flex: 1 },
  dev: { alignSelf: "flex-end", borderRadius: 14, bottom: 78, paddingHorizontal: 12, paddingVertical: 8, position: "absolute", right: 12 },
});
