import { useState } from "react";
import { Alert, StyleSheet, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { IconMapPin } from "@tabler/icons-react-native";
import { AppButton, AppHeader, AppScreen, AppText, ButtonLabel } from "@/src/core/ui";
import { spacing, typography, useTheme } from "@/src/core/theme";
import type { Coordinate, Place } from "@/src/core/api";
import { OpenFreeMapMapProvider } from "@/src/feature/map/components/MapProvider";
import { rememberDestination } from "@/src/feature/navigation/recentDestinations";

const CITY_CENTER: Coordinate = { lat: -18.8792, lon: 47.5079 };

export default function DestinationMapScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [selected, setSelected] = useState<Coordinate | null>(null);
  const [name, setName] = useState("");

  const continueToRoutes = async () => {
    if (!selected) return;
    const placeName = name.trim() || "Point choisi sur la carte";
    const place: Place = {
      id: `map:${selected.lat.toFixed(5)}:${selected.lon.toFixed(5)}`,
      name: placeName,
      address: "Position choisie sur la carte",
      ...selected,
    };
    try {
      await rememberDestination(place);
    } catch (cause) {
      Alert.alert(
        "Destination non enregistrée",
        cause instanceof Error
          ? `${cause.message} Vous pouvez tout de même continuer.`
          : "La destination récente n’a pas pu être enregistrée. Vous pouvez tout de même continuer.",
        [
          { text: "Annuler", style: "cancel" },
          { text: "Continuer", onPress: () => openRoutes(placeName) },
        ],
      );
      return;
    }
    openRoutes(placeName);
  };

  const openRoutes = (placeName: string) => {
    if (!selected) return;
    router.replace({
      pathname: "/routes",
      params: {
        place: placeName,
        destinationLat: String(selected.lat),
        destinationLon: String(selected.lon),
      },
    });
  };

  return (
    <AppScreen>
      <AppHeader title="Choisir sur la carte" back />
      <View style={styles.content}>
        <View style={[styles.instruction, { backgroundColor: colors.primarySoft }]}>
          <IconMapPin size={21} color={colors.primary} />
          <AppText style={styles.instructionText}>
            Touchez la carte à l’emplacement de votre destination.
          </AppText>
        </View>
        <View style={styles.map}>
          <OpenFreeMapMapProvider
            center={selected ?? CITY_CENTER}
            onMapPress={setSelected}
            showPin={selected !== null}
            variant="city"
          />
        </View>
        {selected ? (
          <>
            <AppText variant="muted">Emplacement sélectionné. Vous pouvez lui donner un nom.</AppText>
            <TextInput
              accessibilityLabel="Nom de la destination choisie"
              maxLength={100}
              onChangeText={setName}
              placeholder="Nom du lieu (facultatif)"
              placeholderTextColor={colors.muted}
              returnKeyType="done"
              style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.line, color: colors.text }]}
              value={name}
            />
          </>
        ) : null}
        <View style={styles.footer}>
          <AppButton disabled={!selected} onPress={() => void continueToRoutes()}>
            <ButtonLabel>Calculer l’itinéraire</ButtonLabel>
          </AppButton>
          <AppText variant="muted" style={styles.note}>
            Le calcul de l’itinéraire nécessite une connexion et une position de départ disponible.
          </AppText>
        </View>
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1, gap: spacing.md, padding: spacing.lg },
  instruction: { alignItems: "center", borderRadius: 14, flexDirection: "row", gap: spacing.sm, padding: spacing.md },
  instructionText: { flex: 1, fontFamily: typography.semibold },
  map: { flex: 1, minHeight: 260 },
  input: { borderRadius: 14, borderWidth: 1, fontFamily: typography.body, minHeight: 48, paddingHorizontal: spacing.md },
  footer: { gap: spacing.sm, marginTop: "auto" },
  note: { textAlign: "center" },
});
