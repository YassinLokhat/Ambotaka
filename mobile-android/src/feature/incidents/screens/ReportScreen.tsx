import { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { IconAlertTriangle, IconChevronDown, IconCurrentLocation, IconMap } from "@tabler/icons-react-native";
import { AppBanner, AppButton, AppHeader, AppPill, AppScreen, AppText, ButtonLabel } from "@/src/core/ui";
import { radius, spacing, typography, useTheme } from "@/src/core/theme";
import { requestForegroundLocation } from "@/src/core/location/foregroundLocation";
import { reportCategories, reportSeverities } from "@/src/feature/incidents/mocks/report";
import { OpenFreeMapMapProvider } from "@/src/feature/map/components/MapProvider";

export default function ReportScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ category?: string; description?: string; severity?: string; location?: string; lat?: string; lon?: string; demo?: string }>();
  const { colors } = useTheme();
  const [category, setCategory] = useState(params.category ?? "");
  const [description, setDescription] = useState(params.description ?? "");
  const [severity, setSeverity] = useState(params.severity ?? "");
  const location = params.location ?? "";
  const hasLocation = Number.isFinite(Number(params.lat)) && Number.isFinite(Number(params.lon)) && Boolean(params.lat && params.lon);
  const [attempted, setAttempted] = useState(false);
  const [categorySheet, setCategorySheet] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const dirty = Boolean(category || description || severity || location);

  const openLocation = (demo?: string, coordinate?: { lat: number; lon: number }) => {
    router.push({
      pathname: "/report-location",
      params: {
        category,
        description,
        severity,
        ...(params.lat && params.lon ? { lat: params.lat, lon: params.lon } : {}),
        ...(coordinate ? { lat: String(coordinate.lat), lon: String(coordinate.lon) } : {}),
        ...(demo ? { demo } : {}),
      },
    });
  };
  const requestMyPosition = async () => {
    try {
      const result = await requestForegroundLocation();
      if (!result.granted) {
        openLocation("denied");
        return;
      }
      openLocation(
        result.accuracyMeters !== null && result.accuracyMeters > 200 ? "approx" : undefined,
        result.coordinate,
      );
    } catch {
      Alert.alert("Position indisponible", "Impossible d’obtenir votre position. Vous pouvez choisir sur la carte.");
    }
  };
  const continueToReview = () => {
    setAttempted(true);
    if (!category || !hasLocation) return;
    router.push({
      pathname: "/report-review",
      params: { category, description, severity, location, lat: params.lat, lon: params.lon },
    });
  };
  const leave = () => {
    setConfirmLeave(false);
    router.replace("/(tabs)/incidents");
  };

  return (
    <AppScreen>
      <AppHeader title="Signaler un incident" back />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.step}>
            <AppPill>1 SUR 2</AppPill>
            <AppText variant="label">Informations</AppText>
          </View>
          <AppText variant="title">Nature de l’incident</AppText>
          <AppText variant="label">Catégorie *</AppText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sélectionner une catégorie"
            onPress={() => setCategorySheet(true)}
            style={[styles.selector, { backgroundColor: colors.surface, borderColor: attempted && !category ? colors.danger : colors.line }]}
          >
            {category ? <IconAlertTriangle size={18} color={colors.muted} /> : null}
            <AppText style={[styles.flex, { color: category ? colors.text : colors.muted }]}>{category || "Sélectionner une catégorie"}</AppText>
            <IconChevronDown size={16} color={colors.muted} />
          </Pressable>
          {attempted && !category ? <AppText style={{ color: colors.danger }}>Sélectionnez une catégorie.</AppText> : null}
          <AppText variant="label">Description · facultative</AppText>
          <View style={[styles.description, { backgroundColor: colors.surface, borderColor: colors.line }]}>
            <TextInput
              accessibilityLabel="Description facultative"
              maxLength={300}
              multiline
              onChangeText={setDescription}
              placeholder="Décrivez ce que vous avez observé…"
              placeholderTextColor={colors.muted}
              style={[styles.input, { color: colors.text }]}
              value={description}
            />
            <AppText variant="label" style={styles.counter}>{description.length} / 300</AppText>
          </View>
          <AppText variant="label">Gravité · facultative</AppText>
          <View style={styles.row}>
            {reportSeverities.map((value) => (
              <Pressable key={value} onPress={() => setSeverity(severity === value ? "" : value)}>
                <AppPill tone={severity === value ? "blue" : "neutral"}>{value}</AppPill>
              </Pressable>
            ))}
          </View>
          <AppText variant="title">Localisation *</AppText>
          {hasLocation ? (
            <>
              <OpenFreeMapMapProvider
                center={{ lat: Number(params.lat), lon: Number(params.lon) }}
                variant="report"
                height={142}
                showPin
              />
              <View style={styles.locationRow}>
                <View style={styles.flex}>
                  <AppText style={{ fontFamily: typography.semibold }}>{location}</AppText>
                  <AppPill tone="success">Position confirmée</AppPill>
                </View>
                <AppButton variant="quiet" onPress={() => openLocation()}>Modifier</AppButton>
              </View>
            </>
          ) : (
            <>
              <View style={styles.row}>
                <AppButton variant="outline" onPress={() => void requestMyPosition()}>
                  <View style={styles.buttonRow}><IconCurrentLocation size={17} color={colors.primary} /><AppText style={{ color: colors.primary, fontFamily: typography.semibold }}>Ma position</AppText></View>
                </AppButton>
                <AppButton variant="outline" onPress={() => openLocation()}>
                  <View style={styles.buttonRow}><IconMap size={17} color={colors.primary} /><AppText style={{ color: colors.primary, fontFamily: typography.semibold }}>Choisir sur la carte</AppText></View>
                </AppButton>
              </View>
              {attempted && !location ? (
                <AppText style={{ color: colors.danger }}>Confirmez la position avant de poursuivre.</AppText>
              ) : (
                <>
                  <OpenFreeMapMapProvider variant="report" height={113} />
                  <AppText variant="muted">Position à confirmer.</AppText>
                </>
              )}
            </>
          )}
          {params.demo === "error" ? <AppBanner tone="danger" title="Envoi non confirmé" message="Vos informations sont conservées. Vérifiez la connexion, puis réessayez." /> : null}
        </ScrollView>
        <View style={styles.footer}>
          <AppButton onPress={continueToReview}>
            <View style={styles.buttonRow}>
              <ButtonLabel>Vérifier et envoyer</ButtonLabel>
            </View>
          </AppButton>
          {dirty ? <AppButton variant="quiet" onPress={() => setConfirmLeave(true)}>Abandonner</AppButton> : null}
        </View>
      </KeyboardAvoidingView>
      <Modal transparent animationType="slide" visible={categorySheet} onRequestClose={() => setCategorySheet(false)}>
        <View style={[styles.backdrop, { backgroundColor: colors.overlay }]}>
          <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
            <AppText variant="title">Catégorie</AppText>
            {reportCategories.map((value) => (
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ selected: category === value }}
                key={value}
                onPress={() => {
                  setCategory(value);
                  setCategorySheet(false);
                }}
                style={[styles.option, { borderBottomColor: colors.line }]}
              >
                <AppText>{value}</AppText>
                {category === value ? <AppPill>Choisie</AppPill> : null}
              </Pressable>
            ))}
          </View>
        </View>
      </Modal>
      <Modal transparent animationType="fade" visible={confirmLeave} onRequestClose={() => setConfirmLeave(false)}>
        <View style={[styles.dialogBackdrop, { backgroundColor: colors.overlay }]}>
          <View style={[styles.dialog, { backgroundColor: colors.surface }]}>
            <AppPill tone="warning">Attention</AppPill>
            <AppText variant="title">Abandonner le signalement ?</AppText>
            <AppText variant="muted">Les informations saisies dans ce formulaire seront perdues.</AppText>
            <View style={styles.row}>
              <AppButton variant="outline" onPress={() => setConfirmLeave(false)}>Continuer</AppButton>
              <AppButton variant="danger" onPress={leave}>Abandonner</AppButton>
            </View>
          </View>
        </View>
      </Modal>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { gap: spacing.sm, padding: spacing.xl },
  step: { alignItems: "center", flexDirection: "row", gap: 7 },
  selector: { alignItems: "center", borderRadius: 13, borderWidth: 1, flexDirection: "row", gap: 9, minHeight: 48, paddingHorizontal: 12 },
  description: { borderRadius: 13, borderWidth: 1, height: 82, paddingHorizontal: 12, paddingTop: 8 },
  input: { flex: 1, fontFamily: typography.body, fontSize: 13, textAlignVertical: "top" },
  counter: { alignSelf: "flex-end", paddingBottom: 8 },
  row: { alignItems: "center", flexDirection: "row", gap: 7 },
  locationRow: { alignItems: "center", flexDirection: "row", gap: spacing.sm },
  buttonRow: { alignItems: "center", flexDirection: "row", gap: 6 },
  footer: { gap: spacing.xs, paddingHorizontal: spacing.xl, paddingBottom: spacing.md },
  backdrop: { flex: 1, justifyContent: "flex-end" },
  sheet: { borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, gap: spacing.sm, padding: spacing.xl },
  option: { alignItems: "center", borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: "row", justifyContent: "space-between", minHeight: 48 },
  dialogBackdrop: { alignItems: "center", flex: 1, justifyContent: "center", padding: spacing.xl },
  dialog: { borderRadius: radius.xl, gap: spacing.md, maxWidth: 360, padding: spacing.xl, width: "100%" },
});
