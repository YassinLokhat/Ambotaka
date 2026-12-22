import { useEffect, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { IconHistory, IconMapPin, IconSearch, IconX } from "@tabler/icons-react-native";
import { AppBanner, AppButton, AppHeader, AppPill, AppScreen, AppText } from "@/src/core/ui";
import { spacing, typography, useTheme } from "@/src/core/theme";
import { useNetworkStatus } from "@/src/core/network/useNetworkStatus";
import { ApiError, api, type Place } from "@/src/core/api";
import { listRecentDestinations, rememberDestination } from "@/src/feature/navigation/recentDestinations";

export default function DestinationScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ demo?: string; query?: string }>();
  const { isOffline } = useNetworkStatus();
  const { colors } = useTheme();
  const [query, setQuery] = useState(params.demo === "typing" ? "Ano" : params.query ?? "");
  const [results, setResults] = useState<Place[]>([]);
  const [recentPlaces, setRecentPlaces] = useState<Place[]>([]);
  const [recentError, setRecentError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const offline = params.demo === "offline" || isOffline;
  const normalized = query.trim().toLocaleLowerCase("fr");

  useEffect(() => {
    let active = true;
    void listRecentDestinations()
      .then((places) => {
        if (active) setRecentPlaces(places);
      })
      .catch((cause: unknown) => {
        if (active) {
          setRecentError(cause instanceof Error
            ? cause.message
            : "Les destinations récentes n’ont pas pu être chargées.");
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const search = query.trim();
    if (offline || search.length < 2) {
      return () => {
        active = false;
      };
    }
    const resetTimer = setTimeout(() => {
      setLoading(true);
      setResults([]);
      setError(null);
    }, 0);
    const timer = setTimeout(() => {
      void api.searchPlaces(search)
        .then((response) => {
          if (active) setResults(response.places);
        })
        .catch((cause: unknown) => {
          if (!active) return;
          setResults([]);
          setError(cause instanceof ApiError ? cause.message : "La recherche est indisponible.");
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 350);
    return () => {
      active = false;
      clearTimeout(resetTimer);
      clearTimeout(timer);
    };
  }, [offline, query, retry]);

  const pick = (place: Place) => {
    const openRoute = () => router.push({
      pathname: "/routes",
      params: {
        place: place.name,
        destinationLat: String(place.lat),
        destinationLon: String(place.lon),
      },
    });
    void rememberDestination(place)
      .then(() => {
        setRecentPlaces((recent) => [place, ...recent.filter((item) => item.id !== place.id)].slice(0, 5));
        openRoute();
      })
      .catch((cause: unknown) => {
        Alert.alert(
          "Destination non enregistrée",
          cause instanceof Error
            ? `${cause.message} Vous pouvez tout de même continuer.`
            : "La destination récente n’a pas pu être enregistrée. Vous pouvez tout de même continuer.",
          [
            { text: "Annuler", style: "cancel" },
            { text: "Continuer", onPress: openRoute },
          ],
        );
      });
  };

  return (
    <AppScreen>
      <AppHeader title="Destination" back />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={[styles.search, { backgroundColor: colors.surface, borderColor: normalized ? colors.primary : colors.line }]}>
            <IconSearch size={20} color={colors.primary} />
            <TextInput
              accessibilityLabel="Rechercher une destination"
              autoFocus
              onChangeText={(value) => {
                setQuery(value);
                if (value.trim().length < 2) {
                  setError(null);
                  setLoading(false);
                  setResults([]);
                }
              }}
              placeholder="Où souhaitez-vous aller ?"
              placeholderTextColor={colors.muted}
              returnKeyType="search"
              style={[styles.input, { color: colors.text }]}
              value={query}
            />
            {query ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Effacer la recherche"
                hitSlop={4}
                onPress={() => setQuery("")}
                style={styles.clearButton}
              >
                <IconX size={17} color={colors.muted} />
              </Pressable>
            ) : null}
          </View>
          {offline ? (
            <AppBanner title="Vous êtes hors connexion" message="La recherche en ligne n’est pas disponible." />
          ) : null}
          {recentError && !normalized ? (
            <AppBanner tone="danger" title="Destinations récentes indisponibles" message={recentError} />
          ) : null}
          {!normalized ? (
            <AppButton
              variant="outline"
              onPress={() => router.push("/destination-map")}
            >
              Choisir un point sur la carte
            </AppButton>
          ) : null}
          {(!offline && normalized.length >= 2 && loading) || params.demo === "loading" ? (
            <View style={styles.state}>
              <AppPill>Recherche en cours…</AppPill>
              <AppText variant="muted" style={styles.center}>Les suggestions s’afficheront dès qu’elles seront disponibles.</AppText>
            </View>
          ) : normalized.length === 0 ? (
            <>
              <AppText variant="label">DESTINATIONS RÉCENTES</AppText>
              {recentPlaces.length ? recentPlaces.map((place) => (
                <PlaceRow
                  key={place.id}
                  title={place.name}
                  subtitle={place.address}
                  recent
                  onPress={() => pick(place)}
                />
              )) : (
                <View style={styles.state}>
                  <AppText variant="muted" style={styles.center}>
                    Vos destinations sélectionnées apparaîtront ici.
                  </AppText>
                </View>
              )}
            </>
          ) : offline ? (
            <>
              <AppText variant="title">Recherche indisponible</AppText>
              <AppText variant="muted" style={styles.center}>La recherche de destinations nécessite une connexion.</AppText>
            </>
          ) : error ? (
            <View style={styles.state}>
              <AppText variant="title">Recherche indisponible</AppText>
              <AppText variant="muted" style={styles.center}>{error}</AppText>
              <AppButton variant="outline" onPress={() => setRetry((value) => value + 1)}>Réessayer</AppButton>
            </View>
          ) : normalized.length < 2 ? (
            <View style={styles.state}>
              <AppText variant="muted" style={styles.center}>Saisissez au moins deux caractères pour rechercher un lieu.</AppText>
            </View>
          ) : results.length === 0 ? (
            <View style={styles.state}>
              <AppText variant="title">Aucun résultat trouvé</AppText>
              <AppText variant="muted" style={styles.center}>Vérifiez l’orthographe ou essayez avec un autre nom de lieu.</AppText>
              <AppButton variant="outline" onPress={() => setQuery("")}>Effacer la recherche</AppButton>
            </View>
          ) : (
            <>
              <AppText variant="label">SUGGESTIONS</AppText>
              {results.map((place) => (
                <PlaceRow
                  key={place.id}
                  title={place.name}
                  subtitle={place.address}
                  recent={false}
                  onPress={() => pick(place)}
                />
              ))}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </AppScreen>
  );
}

function PlaceRow({ title, subtitle, recent, onPress }: { title: string; subtitle: string; recent: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={[styles.place, { backgroundColor: colors.surface }]}>
      <View style={[styles.placeIcon, { backgroundColor: colors.primarySoft }]}>
        {recent ? <IconHistory size={19} color={colors.primary} /> : <IconMapPin size={19} color={colors.primary} />}
      </View>
      <View style={styles.placeCopy}>
        <AppText style={{ fontFamily: typography.semibold }}>{title}</AppText>
        <AppText variant="muted">{subtitle}</AppText>
      </View>
      <AppText style={{ color: colors.muted }}>›</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { gap: spacing.md, padding: spacing.xl },
  search: { alignItems: "center", borderRadius: 14, borderWidth: 1, flexDirection: "row", gap: 10, paddingHorizontal: 13, minHeight: 50 },
  clearButton: { alignItems: "center", height: 44, justifyContent: "center", width: 44 },
  input: { flex: 1, fontFamily: typography.semibold, fontSize: 14, paddingVertical: 8 },
  state: { alignItems: "center", gap: spacing.md, paddingVertical: spacing.xl },
  center: { textAlign: "center" },
  place: { alignItems: "center", borderRadius: 14, flexDirection: "row", gap: 12, padding: 12 },
  placeIcon: { alignItems: "center", borderRadius: 13, height: 40, justifyContent: "center", width: 40 },
  placeCopy: { flex: 1, gap: 3 },
});
