import { useCallback, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { IconHistory, IconMapPin, IconSearch } from "@tabler/icons-react-native";
import { AppBanner, AppButton, AppCard, AppScreen, AppText, ButtonLabel } from "@/src/core/ui";
import { spacing, typography, useTheme } from "@/src/core/theme";
import { getActiveTrip, listTripHistory, type ActiveTrip } from "@/src/feature/navigation/tripStore";

export default function TripsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [recentDestinations, setRecentDestinations] = useState<string[]>([]);
  const [activeTrip, setActiveTrip] = useState<ActiveTrip | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);
  useFocusEffect(useCallback(() => {
    let active = true;
    const loadRecentDestinations = async () => {
      try {
        const [history, current] = await Promise.all([listTripHistory(), getActiveTrip()]);
        const unique = [...new Set(history.map((trip) => trip.destinationName).filter(Boolean))].slice(0, 3);
        if (active) {
          setRecentDestinations(unique);
          setActiveTrip(current);
        }
      } catch (cause) {
        if (active) setHistoryError(cause instanceof Error ? cause.message : "Les destinations récentes sont indisponibles.");
      }
    };
    void loadRecentDestinations();
    return () => {
      active = false;
    };
  }, []));

  const searchDestination = (name?: string) => router.push({
    pathname: "/destination",
    params: name ? { query: name } : {},
  });

  return (
    <AppScreen scroll contentStyle={styles.content}>
      <View style={styles.heading}>
        <AppText variant="heading">Trajets</AppText>
        <AppText variant="muted">Préparez votre prochain déplacement</AppText>
      </View>
      <View style={[styles.hero, { backgroundColor: colors.nightSurface }]}>
        <AppText style={{ color: colors.primary, fontFamily: typography.semibold, fontSize: 10 }}>PLANIFICATION</AppText>
        <AppText style={[styles.heroTitle, { color: colors.nightText }]}>Où allez-vous ?</AppText>
        <AppText style={[styles.heroCopy, { color: colors.nightMuted }]}>Comparez les options avant de prendre la route.</AppText>
        <AppButton onPress={() => searchDestination()}>
          <View style={styles.buttonRow}>
            <IconSearch size={17} color={colors.onPrimary} />
            <ButtonLabel>Rechercher un itinéraire</ButtonLabel>
          </View>
        </AppButton>
      </View>
      {activeTrip ? (
        <AppCard>
          <AppText variant="label">TRAJET EN COURS</AppText>
          <AppText variant="title">Vers {activeTrip.destinationName}</AppText>
          <AppText variant="muted">Reprenez la navigation active sur cet appareil.</AppText>
          <AppButton onPress={() => router.push("/navigation")}><ButtonLabel>Reprendre le trajet</ButtonLabel></AppButton>
        </AppCard>
      ) : null}
      <AppText variant="label">DESTINATIONS RÉCENTES</AppText>
      {historyError ? <AppBanner tone="warning" title="Historique indisponible" message={historyError} /> : null}
      {recentDestinations.length > 0 ? recentDestinations.map((destination) => (
        <PlaceLink
          key={destination}
          title={destination}
          subtitle="Destination d’un trajet enregistré"
          onPress={() => searchDestination(destination)}
        />
      )) : !historyError ? (
        <AppText variant="muted">Les destinations de vos trajets enregistrés apparaîtront ici.</AppText>
      ) : null}
      <AppText variant="label">VOS DÉPLACEMENTS</AppText>
      <Pressable onPress={() => router.navigate("/(tabs)/history")} style={styles.place}>
        <View style={[styles.placeIcon, { backgroundColor: colors.primarySoft }]}>
          <IconHistory size={19} color={colors.primary} />
        </View>
        <View style={styles.placeCopy}>
          <AppText style={{ fontFamily: typography.semibold }}>Historique des trajets</AppText>
          <AppText variant="muted">Consulter les trajets enregistrés</AppText>
        </View>
      </Pressable>
    </AppScreen>
  );
}

function PlaceLink({ title, subtitle, onPress }: { title: string; subtitle: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} style={[styles.place, { backgroundColor: colors.surface }]}>
      <View style={[styles.placeIcon, { backgroundColor: colors.primarySoft }]}>
        <IconMapPin size={19} color={colors.primary} />
      </View>
      <View style={styles.placeCopy}>
        <AppText style={{ fontFamily: typography.semibold }}>{title}</AppText>
        <AppText variant="muted">{subtitle}</AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  heading: { gap: 2, marginBottom: 3 },
  hero: { borderRadius: 18, gap: 9, padding: spacing.lg },
  heroTitle: { fontFamily: typography.display, fontSize: 23 },
  heroCopy: { fontFamily: typography.body, fontSize: 13, lineHeight: 19 },
  buttonRow: { alignItems: "center", flexDirection: "row", gap: 8 },
  place: { alignItems: "center", borderRadius: 14, flexDirection: "row", gap: 12, minHeight: 64, padding: 12 },
  placeIcon: { alignItems: "center", borderRadius: 13, height: 40, justifyContent: "center", width: 40 },
  placeCopy: { flex: 1, gap: 3 },
});
