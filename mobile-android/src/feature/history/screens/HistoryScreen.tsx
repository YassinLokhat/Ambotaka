import { useCallback, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  Pressable,
  SectionList,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { IconChevronRight, IconRoute, IconSearch, IconX } from "@tabler/icons-react-native";
import { AppBanner, AppButton, AppCard, AppPill, AppText, ThemeToggle } from "@/src/core/ui";
import { spacing, typography, useTheme } from "@/src/core/theme";
import { listTripHistory } from "@/src/feature/navigation/tripStore";
import { toHistoryTrip, type HistoryTrip } from "@/src/feature/history/historyUtils";

type Period = "Tous" | "7 jours" | "30 jours";

export default function HistoryScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ demo?: string; deleted?: string }>();
  const { colors } = useTheme();
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [period, setPeriod] = useState<Period>("Tous");
  const [trips, setTrips] = useState<HistoryTrip[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [referenceNow, setReferenceNow] = useState(0);
  const refreshHistory = useRef<(() => void) | null>(null);
  const demo = params.demo;
  const removed = params.deleted;
  useFocusEffect(useCallback(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const history = await listTripHistory();
        if (active) {
          setReferenceNow(Date.now());
          setTrips(history.map(toHistoryTrip));
        }
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "Impossible de charger l’historique local.");
      } finally {
        if (active) setLoading(false);
      }
    };
    refreshHistory.current = () => void load();
    refreshHistory.current();
    return () => {
      active = false;
      refreshHistory.current = null;
    };
  }, []));

  const visible = useMemo(() => trips.filter((trip) => {
    if (removed === trip.id) return false;
    const ageDays = (referenceNow - Date.parse(trip.startedAt)) / (24 * 60 * 60 * 1000);
    if (period === "7 jours" && (!Number.isFinite(ageDays) || ageDays > 7)) return false;
    if (period === "30 jours" && (!Number.isFinite(ageDays) || ageDays > 30)) return false;
    const text = `${trip.from} ${trip.to}`.toLocaleLowerCase("fr");
    return text.includes(query.trim().toLocaleLowerCase("fr"));
  }), [period, query, referenceNow, removed, trips]);
  const sections = [
    { title: "RÉCEMMENT", data: visible.filter((trip) => trip.recent) },
    { title: "PLUS ANCIENS", data: visible.filter((trip) => !trip.recent) },
  ].filter((section) => section.data.length > 0);

  const openTrip = (trip: HistoryTrip) => router.push(`/history/${trip.id}`);
  const searchButton = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={searchOpen ? "Fermer la recherche" : "Rechercher"}
      onPress={() => {
        setSearchOpen(!searchOpen);
        setQuery("");
      }}
      style={[styles.iconButton, { backgroundColor: colors.surfaceAlt }]}
    >
      {searchOpen ? <IconX size={19} color={colors.text} /> : <IconSearch size={19} color={colors.text} />}
    </Pressable>
  );

  if (demo === "loading" || loading) {
    return (
      <SafeAreaView edges={["top"]} style={[styles.screen, { backgroundColor: colors.background }]}>
        <HistoryHeader right={<ThemeToggle />} />
        <View style={styles.state}>
          <AppText variant="muted">Chargement de l’historique…</AppText>
          {[0, 1, 2].map((item) => <AppCard key={item}><AppText variant="muted">•••</AppText></AppCard>)}
        </View>
      </SafeAreaView>
    );
  }

  if (demo === "error" || error) {
    return (
      <SafeAreaView edges={["top"]} style={[styles.screen, { backgroundColor: colors.background }]}>
        <HistoryHeader right={<ThemeToggle />} />
        <View style={styles.state}>
          <AppBanner title="Historique indisponible" message={error ?? "Impossible de charger l’historique pour le moment."} />
          <AppButton variant="outline" onPress={() => refreshHistory.current?.()}>Réessayer</AppButton>
        </View>
      </SafeAreaView>
    );
  }

  const noTrips = demo === "empty" || (visible.length === 0 && !query.trim());
  const noResults = demo === "nomatch" || (visible.length === 0 && !!query.trim());

  return (
    <SafeAreaView edges={["top"]} style={[styles.screen, { backgroundColor: colors.background }]}>
      <HistoryHeader right={<View style={styles.headerActions}>{searchButton}<ThemeToggle /></View>} />
      {searchOpen ? (
        <View style={[styles.searchField, { backgroundColor: colors.surfaceAlt }]}>
          <IconSearch size={17} color={colors.muted} />
          <TextInput
            accessibilityLabel="Rechercher un lieu"
            autoFocus
            onChangeText={setQuery}
            placeholder="Rechercher un lieu"
            placeholderTextColor={colors.muted}
            style={[styles.input, { color: colors.text }]}
            value={query}
          />
          {query ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Effacer la recherche" onPress={() => setQuery("")}>
              <IconX size={16} color={colors.muted} />
            </Pressable>
          ) : null}
        </View>
      ) : (
        <View style={styles.intro}>
          <AppText variant="muted">Retrouvez vos déplacements et leurs résumés.</AppText>
          <View style={styles.filters}>
            {(["Tous", "7 jours", "30 jours"] as Period[]).map((value) => (
              <Filter key={value} active={period === value} onPress={() => setPeriod(value)}>{value}</Filter>
            ))}
          </View>
        </View>
      )}
      {noTrips || noResults ? (
        <View style={styles.empty}>
          <View style={[styles.emptyIcon, { backgroundColor: colors.primarySoft }]}>
            {noResults ? <IconSearch size={22} color={colors.primary} /> : <IconRoute size={22} color={colors.primary} />}
          </View>
          <AppText variant="title">{noResults ? "Aucun trajet correspondant" : "Aucun trajet enregistré"}</AppText>
          <AppText variant="muted" style={styles.center}>
            {noResults
              ? "Vérifiez le nom du lieu ou modifiez votre recherche."
              : "Vos déplacements terminés et enregistrés apparaîtront ici."}
          </AppText>
          {noResults ? (
            <AppButton variant="outline" onPress={() => setQuery("")}>Effacer la recherche</AppButton>
          ) : (
            <AppButton variant="outline" onPress={() => router.navigate("/(tabs)/map")}>Voir la carte</AppButton>
          )}
        </View>
      ) : (
        <SectionList
          contentContainerStyle={styles.list}
          keyExtractor={(item) => item.id}
          sections={sections}
          renderSectionHeader={({ section }) => <AppText variant="label">{section.title}</AppText>}
          renderItem={({ item }) => <TripRow trip={item} onPress={() => openTrip(item)} />}
          ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
          keyboardShouldPersistTaps="handled"
        />
      )}
      {__DEV__ ? (
        <Pressable accessibilityRole="button" onPress={() => router.push("/dev-states")} style={[styles.dev, { backgroundColor: colors.primary }]}>
          <AppText style={{ color: colors.onPrimary, fontFamily: typography.semibold, fontSize: 10 }}>ÉTATS</AppText>
        </Pressable>
      ) : null}
    </SafeAreaView>
  );
}

function HistoryHeader({ right }: { right: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.header, { backgroundColor: colors.surface }]}>
      <AppText variant="heading" style={styles.flex}>Historique</AppText>
      {right}
    </View>
  );
}

function Filter({ active, children, onPress }: { active: boolean; children: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: active }} style={[styles.filter, { backgroundColor: active ? colors.primarySoft : colors.surfaceAlt }]}>
      <AppText style={{ color: active ? colors.primary : colors.muted, fontFamily: typography.semibold, fontSize: 11 }}>{children}</AppText>
    </Pressable>
  );
}

function TripRow({ trip, onPress }: { trip: HistoryTrip; onPress: () => void }) {
  const { colors } = useTheme();
  const statusTone = trip.statusLabel === "Terminé" ? "success" : "warning";
  return (
    <Pressable accessibilityRole="button" onPress={onPress}>
      <AppCard style={styles.tripCard}>
        <View style={styles.tripTop}>
          <View style={[styles.tripIcon, { backgroundColor: colors.primarySoft }]}>
            <IconRoute size={18} color={colors.primary} />
          </View>
          <View style={styles.tripCopy}>
            <AppText style={{ fontFamily: typography.semibold }} numberOfLines={1}>{trip.from} → {trip.to}</AppText>
            <AppText variant="muted">{trip.date}</AppText>
          </View>
          <IconChevronRight size={17} color={colors.muted} />
        </View>
        <View style={styles.tripBottom}>
          <AppPill tone={statusTone}>{trip.statusLabel}</AppPill>
          <AppText variant="muted">
            {trip.minutes} min · {trip.kilometers !== "—" ? `${trip.kilometers} km prévus` : "Distance indisponible"}
          </AppText>
        </View>
      </AppCard>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { alignItems: "center", flexDirection: "row", gap: spacing.md, paddingHorizontal: spacing.xl, paddingVertical: spacing.md },
  headerActions: { alignItems: "center", flexDirection: "row", gap: spacing.sm },
  iconButton: { alignItems: "center", borderRadius: 14, height: 44, justifyContent: "center", width: 44 },
  flex: { flex: 1 },
  intro: { gap: spacing.md, paddingHorizontal: spacing.xl, paddingTop: spacing.md },
  filters: { flexDirection: "row", gap: 6 },
  filter: { alignItems: "center", borderRadius: 30, minHeight: 44, paddingHorizontal: 12 },
  searchField: { alignItems: "center", borderRadius: 14, flexDirection: "row", gap: spacing.sm, margin: spacing.xl, minHeight: 46, paddingHorizontal: 12 },
  input: { flex: 1, fontFamily: typography.semibold, fontSize: 13, paddingVertical: 7 },
  list: { gap: spacing.sm, padding: spacing.xl, paddingBottom: 36 },
  tripCard: { gap: spacing.sm, padding: 12 },
  tripTop: { alignItems: "center", flexDirection: "row", gap: 10 },
  tripIcon: { alignItems: "center", borderRadius: 12, height: 36, justifyContent: "center", width: 36 },
  tripCopy: { flex: 1, gap: 2 },
  tripBottom: { alignItems: "center", flexDirection: "row", gap: 10 },
  empty: { alignItems: "center", flex: 1, gap: spacing.md, justifyContent: "center", padding: spacing.xl },
  emptyIcon: { alignItems: "center", borderRadius: 15, height: 52, justifyContent: "center", width: 52 },
  center: { textAlign: "center" },
  state: { flex: 1, gap: spacing.md, justifyContent: "center", padding: spacing.xl },
  dev: { alignSelf: "flex-end", borderRadius: 14, bottom: 10, paddingHorizontal: 12, paddingVertical: 8, position: "absolute", right: 12 },
});
