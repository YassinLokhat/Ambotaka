import { useEffect, useMemo, useState } from "react";
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { IconAlertTriangle, IconFilter, IconMapPin, IconPlus } from "@tabler/icons-react-native";
import { AppBanner, AppButton, AppPill, AppText, ThemeToggle } from "@/src/core/ui";
import { spacing, typography, useTheme } from "@/src/core/theme";
import { useNetworkStatus } from "@/src/core/network/useNetworkStatus";
import { ApiError, api, type Coordinate, type Incident as ApiIncident, type IncidentType } from "@/src/core/api";
import { getForegroundLocation } from "@/src/core/location/foregroundLocation";
import { readCachedIncidents, writeCachedIncidents } from "@/src/feature/incidents/incidentCache";

type Filters = { category: string; severity: string; period: string; zone: number };

const initialFilters: Filters = { category: "Tous", severity: "Toutes", period: "Toutes", zone: 5 };
const categories = ["Tous", "Accident", "Travaux", "Danger", "Embouteillage", "Route bloquée", "Autre"];
const severities = ["Toutes", "Faible", "Modérée", "Élevée"];
const periods = ["Toutes", "Récentes", "Aujourd’hui"];
const zones = [5, 2, 1];
const CITY_CENTER: Coordinate = { lat: -18.8792, lon: 47.5079 };

type IncidentItem = {
  id: string;
  title: string;
  category: string;
  place: string;
  severity: null;
  minutes: number;
  kilometers: number;
  description: string | null;
  updated: string;
  expiresAt: string;
  status: ApiIncident["status"];
};

function categoryName(type: IncidentType): string {
  switch (type) {
    case "ACCIDENT": return "Accident";
    case "EMBOUTEILLAGE": return "Embouteillage";
    case "ROUTE_BLOQUEE": return "Route bloquée";
    case "TRAVAUX": return "Travaux";
    case "DANGER": return "Danger";
    case "AUTRE": return "Autre";
  }
}

function distanceMeters(from: Coordinate, to: Coordinate): number {
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const latDelta = radians(to.lat - from.lat);
  const lonDelta = radians(to.lon - from.lon);
  const value = Math.sin(latDelta / 2) ** 2
    + Math.cos(radians(from.lat)) * Math.cos(radians(to.lat)) * Math.sin(lonDelta / 2) ** 2;
  return 6_371_000 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

function minutesSince(timestamp: string, now: number): number {
  const parsed = Date.parse(timestamp);
  return Number.isFinite(parsed) ? Math.max(0, Math.floor((now - parsed) / 60_000)) : 0;
}

function isToday(timestamp: string, today: string): boolean {
  const parsed = Date.parse(timestamp);
  return Boolean(today) && Number.isFinite(parsed) && new Date(parsed).toDateString() === today;
}

export default function IncidentsScreen() {
  const params = useLocalSearchParams<{ demo?: string }>();
  const router = useRouter();
  const { isOffline } = useNetworkStatus();
  const { colors } = useTheme();
  const [center, setCenter] = useState(CITY_CENTER);
  const [hasGpsPosition, setHasGpsPosition] = useState(false);
  const [locationReady, setLocationReady] = useState(false);
  const [apiIncidents, setApiIncidents] = useState<ApiIncident[]>([]);
  const [loading, setLoading] = useState(true);
  const [referenceNow, setReferenceNow] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [usingCachedData, setUsingCachedData] = useState(false);
  const [locationWarning, setLocationWarning] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [filters, setFilters] = useState(initialFilters);
  const [draft, setDraft] = useState(initialFilters);
  const [filterOpen, setFilterOpen] = useState(false);
  const offline = params.demo === "offline" || isOffline;
  const mode = params.demo ?? "normal";
  useEffect(() => {
    let active = true;
    void getForegroundLocation()
      .then((result) => {
        if (active && result.granted) {
          setCenter(result.coordinate);
          setHasGpsPosition(true);
        }
      })
      .catch(() => {
        if (active) setLocationWarning("Position actuelle indisponible. Les incidents sont centrés sur Antananarivo.");
      })
      .finally(() => {
        if (active) setLocationReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!locationReady) return;
    let active = true;

    const load = async () => {
      setReferenceNow(Date.now());
      setLoading(true);
      setLoadError(null);
      setUsingCachedData(false);
      if (offline) {
        const cached = await readCachedIncidents();
        if (!active) return;
        setApiIncidents(cached);
        setUsingCachedData(cached.length > 0);
        if (cached.length === 0) setLoadError("Aucun incident n’est enregistré sur cet appareil.");
        return;
      }

      try {
        const response = await api.listIncidents(center, 5000);
        if (!active) return;
        setApiIncidents(response.incidents);
        try {
          await writeCachedIncidents(response.incidents);
        } catch {
          if (active) setLoadError("Les incidents sont à jour, mais ne peuvent pas être enregistrés pour une consultation hors connexion.");
        }
      } catch (cause) {
        if (!active) return;
        try {
          const cached = await readCachedIncidents();
          if (!active) return;
          if (cached.length > 0) {
            setApiIncidents(cached);
            setUsingCachedData(true);
            setLoadError(null);
          } else {
            setApiIncidents([]);
            setLoadError(cause instanceof ApiError ? cause.message : "La liste des incidents est indisponible.");
          }
        } catch (cacheCause) {
          if (!active) return;
          setApiIncidents([]);
          setLoadError(cacheCause instanceof Error ? cacheCause.message : "Impossible de charger les incidents enregistrés.");
        }
      }
    };

    void load()
      .catch((cause: unknown) => {
        if (active) setLoadError(cause instanceof Error ? cause.message : "La liste des incidents est indisponible.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [center, locationReady, offline, retry]);

  const visible = useMemo(() => {
    return apiIncidents
      .map<IncidentItem>((incident) => {
        const age = minutesSince(incident.updatedAt, referenceNow);
        const distance = incident.distanceMeters ?? distanceMeters(center, { lat: incident.latitude, lon: incident.longitude });
        return {
          id: incident.id,
          title: categoryName(incident.type),
          category: categoryName(incident.type),
          place: "Localisation approximative · Antananarivo",
          severity: null,
          minutes: age,
          kilometers: distance / 1000,
          description: incident.description,
          updated: incident.updatedAt,
          expiresAt: incident.expiresAt,
          status: incident.status,
        };
      })
      .filter((item) =>
        item.status !== "EXPIRE" &&
        Number.isFinite(Date.parse(item.updated)) &&
        Number.isFinite(Date.parse(item.expiresAt)) &&
        Date.parse(item.expiresAt) > referenceNow &&
        (filters.category === "Tous" || item.category === filters.category) &&
        (filters.severity === "Toutes") &&
        (filters.period === "Toutes" || (filters.period === "Récentes" ? item.minutes <= 20 : isToday(item.updated, referenceNow ? new Date(referenceNow).toDateString() : ""))) &&
        item.kilometers <= filters.zone,
      )
      .sort((left, right) => left.kilometers - right.kilometers);
  }, [apiIncidents, center, filters, referenceNow]);

  return (
    <SafeAreaView edges={["top"]} style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { backgroundColor: colors.surface }]}>
        <AppText variant="heading" style={styles.flex}>Incidents</AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Filtres"
          onPress={() => {
            setDraft(filters);
            setFilterOpen(true);
          }}
          style={[styles.iconButton, { backgroundColor: colors.surfaceAlt }]}
        >
          <IconFilter size={20} color={colors.text} />
        </Pressable>
        <ThemeToggle />
      </View>
      {offline ? (
        <View style={styles.bannerWrap}>
          <AppBanner title="Vous êtes hors connexion" message="Les dernières données enregistrées sur cet appareil sont affichées." />
        </View>
      ) : null}
      {!offline && usingCachedData ? (
        <View style={styles.bannerWrap}>
          <AppBanner title="Données enregistrées" message="Le serveur est indisponible. Les derniers incidents enregistrés sont affichés." />
        </View>
      ) : null}
      {locationWarning && !hasGpsPosition ? (
        <View style={styles.bannerWrap}>
          <AppBanner title="Position indisponible" message={locationWarning} />
        </View>
      ) : null}
      {loadError && !loading && mode !== "error" ? (
        <View style={styles.bannerWrap}>
          <AppBanner tone="danger" title="Incidents indisponibles" message={loadError} />
        </View>
      ) : null}
      <View style={[styles.zone, { backgroundColor: colors.surface, borderColor: colors.line }]}>
        <IconMapPin size={18} color={colors.primary} />
        <AppText style={styles.flex}>{filters.zone === 5 ? hasGpsPosition ? "Près de moi" : "Autour d’Antananarivo" : `À moins de ${filters.zone} km`}</AppText>
        <Pressable accessibilityRole="button" onPress={() => setFilters((value) => ({ ...value, zone: value.zone === 5 ? 2 : value.zone === 2 ? 1 : 5 }))}>
          <AppText style={{ color: colors.primary, fontFamily: typography.semibold }}>Changer</AppText>
        </Pressable>
      </View>
      <View style={styles.quickFilters}>
        {categories.slice(0, 4).map((category) => (
          <FilterChip
            key={category}
            label={category}
            selected={filters.category === category}
            onPress={() => setFilters((value) => ({ ...value, category }))}
          />
        ))}
      </View>
      {mode === "loading" || loading ? (
        <View style={styles.state}>
          {[0, 1, 2].map((item) => <View key={item} style={[styles.skeleton, { backgroundColor: colors.surface }]} />)}
          <AppText variant="muted">Chargement des incidents…</AppText>
        </View>
      ) : mode === "error" ? (
        <View style={styles.state}>
          <AppText variant="title">Incidents indisponibles</AppText>
          <AppText variant="muted" style={styles.center}>{loadError ?? "La liste n’a pas pu être actualisée. Vérifiez votre connexion."}</AppText>
          <AppButton variant="outline" onPress={() => setRetry((value) => value + 1)}>Réessayer</AppButton>
        </View>
      ) : mode === "expired" ? (
        <View style={styles.state}>
          <AppText variant="title">Incident indisponible</AppText>
          <AppText variant="muted" style={styles.center}>Ce signalement n’est plus accessible ou a expiré.</AppText>
        </View>
      ) : visible.length === 0 ? (
        <View style={styles.state}>
          <AppText variant="title">{filters.severity !== "Toutes" ? "Gravité indisponible" : apiIncidents.length === 0 ? "Aucun incident enregistré" : "Aucun incident trouvé"}</AppText>
          <AppText variant="muted" style={styles.center}>
            {filters.severity !== "Toutes"
              ? "Le serveur ne fournit pas de niveau de gravité pour les incidents."
              : loadError ?? (apiIncidents.length === 0 ? "Aucun incident actif n’a été renvoyé pour cette zone." : "Modifiez les filtres ou élargissez la zone de recherche.")}
          </AppText>
          {filters.severity === "Toutes" && apiIncidents.length > 0 ? (
            <AppButton variant="outline" onPress={() => setFilters(initialFilters)}>Effacer les filtres</AppButton>
          ) : loadError ? (
            <AppButton variant="outline" onPress={() => setRetry((value) => value + 1)}>Réessayer</AppButton>
          ) : null}
        </View>
      ) : (
        <FlatList
          contentContainerStyle={styles.list}
          data={visible}
          keyExtractor={(item) => item.id}
          ListHeaderComponent={<AppText variant="label">{visible.length} INCIDENT{visible.length > 1 ? "S" : ""} {usingCachedData || offline ? "EN MÉMOIRE" : "À PROXIMITÉ"}</AppText>}
          ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
          renderItem={({ item }) => <IncidentRow incident={item} onPress={() => router.push(`/incident/${item.id}${offline ? "?demo=offline" : ""}`)} />}
        />
      )}
      <View style={styles.footer}>
        <AppButton onPress={() => router.push("/report")}>
          <View style={styles.buttonRow}>
            <IconPlus size={17} color={colors.onPrimary} />
            <AppText style={{ color: colors.onPrimary, fontFamily: typography.semibold }}>Signaler un incident</AppText>
          </View>
        </AppButton>
      </View>
      <Modal transparent animationType="slide" visible={filterOpen} onRequestClose={() => setFilterOpen(false)}>
        <View style={[styles.backdrop, { backgroundColor: colors.overlay }]}>
          <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
            <View style={[styles.handle, { backgroundColor: colors.line }]} />
            <AppText variant="title">Filtres</AppText>
            <FilterGroup label="CATÉGORIE" values={categories} selected={draft.category} onSelect={(category) => setDraft((value) => ({ ...value, category }))} />
            <FilterGroup label="GRAVITÉ" values={severities} selected={draft.severity} onSelect={(severity) => setDraft((value) => ({ ...value, severity }))} />
            <FilterGroup label="PÉRIODE" values={periods} selected={draft.period} onSelect={(period) => setDraft((value) => ({ ...value, period }))} />
            <FilterGroup label="ZONE" values={zones.map((zone) => zone === 5 ? "Près de moi · Antananarivo" : `À moins de ${zone} km`)} selected={draft.zone === 5 ? "Près de moi · Antananarivo" : `À moins de ${draft.zone} km`} onSelect={(value) => setDraft((draftValue) => ({ ...draftValue, zone: value.startsWith("Près") ? 5 : Number(value.match(/\d+/)?.[0] ?? 5) }))} />
            <View style={styles.buttonRow}>
              <AppButton variant="outline" onPress={() => setDraft(initialFilters)}>Réinitialiser</AppButton>
              <AppButton onPress={() => { setFilters(draft); setFilterOpen(false); }}>
                <AppText style={{ color: colors.onPrimary, fontFamily: typography.semibold }}>Appliquer</AppText>
              </AppButton>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function IncidentRow({ incident, onPress }: { incident: IncidentItem; onPress: () => void }) {
  const { colors } = useTheme();
  const statusLabel = incident.status === "CONFIRME"
    ? "Confirmé"
    : incident.status === "EN_COURS"
      ? "En cours"
      : incident.status === "RESOLU"
        ? "Résolu"
        : "À vérifier";
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={[styles.incidentCard, { backgroundColor: colors.surface, borderColor: colors.line }]}>
      <View style={styles.row}>
        <View style={[styles.incidentIcon, { backgroundColor: colors.primarySoft }]}>
          <IconAlertTriangle size={20} color={colors.primary} />
        </View>
        <View style={styles.incidentCopy}>
          <AppText style={{ fontFamily: typography.semibold }}>{incident.title}</AppText>
          <AppText variant="muted">{incident.place}</AppText>
        </View>
        <AppText variant="label">{String(incident.kilometers).replace(".", ",")} km</AppText>
      </View>
      <View style={styles.row}>
        <AppPill tone="neutral">Gravité non fournie</AppPill>
        <AppPill tone={incident.status === "CONFIRME" ? "success" : "warning"}>{statusLabel}</AppPill>
        <AppText variant="muted" style={styles.flex}>Mis à jour il y a {incident.minutes} min</AppText>
        <AppText variant="muted">›</AppText>
      </View>
    </Pressable>
  );
}

function FilterChip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, { backgroundColor: selected ? colors.primarySoft : colors.surfaceAlt }]}
    >
      <AppText style={{ color: selected ? colors.primary : colors.muted, fontFamily: typography.semibold, fontSize: 11 }}>{label}</AppText>
    </Pressable>
  );
}

function FilterGroup({ label, values, selected, onSelect }: { label: string; values: string[]; selected: string; onSelect: (value: string) => void }) {
  return (
    <View style={styles.filterGroup}>
      <AppText variant="label">{label}</AppText>
      <View style={styles.wrap}>
        {values.map((value) => (
          <FilterChip key={value} label={value} selected={value === selected} onPress={() => onSelect(value)} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  header: { alignItems: "center", flexDirection: "row", gap: spacing.md, paddingHorizontal: spacing.xl, paddingVertical: spacing.md },
  iconButton: { alignItems: "center", borderRadius: 14, height: 44, justifyContent: "center", width: 44 },
  bannerWrap: { paddingHorizontal: spacing.xl, paddingTop: spacing.sm },
  zone: { alignItems: "center", borderRadius: 13, borderWidth: 1, flexDirection: "row", gap: 9, marginHorizontal: spacing.xl, marginTop: spacing.md, minHeight: 46, paddingHorizontal: 12 },
  quickFilters: { flexDirection: "row", gap: 5, paddingHorizontal: spacing.xl, paddingTop: spacing.md },
  chip: { alignItems: "center", borderRadius: 40, minHeight: 44, paddingHorizontal: 11 },
  state: { alignItems: "center", flex: 1, gap: spacing.md, justifyContent: "center", padding: spacing.xl },
  center: { textAlign: "center" },
  skeleton: { borderRadius: 15, height: 90, width: "100%" },
  list: { gap: spacing.sm, padding: spacing.xl, paddingBottom: spacing.md },
  incidentCard: { borderRadius: 16, borderWidth: 1, gap: spacing.sm, padding: 12 },
  row: { alignItems: "center", flexDirection: "row", gap: spacing.sm },
  incidentIcon: { alignItems: "center", borderRadius: 14, height: 42, justifyContent: "center", width: 42 },
  incidentCopy: { flex: 1, gap: 2 },
  footer: { paddingHorizontal: spacing.xl, paddingVertical: spacing.md },
  buttonRow: { alignItems: "center", flexDirection: "row", gap: 8, justifyContent: "center" },
  backdrop: { flex: 1, justifyContent: "flex-end" },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, gap: spacing.md, maxHeight: "90%", padding: spacing.xl },
  handle: { alignSelf: "center", borderRadius: 4, height: 4, marginBottom: 2, width: 36 },
  filterGroup: { gap: spacing.sm },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
});
