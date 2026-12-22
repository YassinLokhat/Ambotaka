import { useEffect, useState } from "react";
import * as Crypto from "expo-crypto";
import { useRouter } from "expo-router";
import {
  Alert,
  Modal,
  Pressable,
  StyleSheet,
  Switch,
  TextInput,
  View,
} from "react-native";
import { IconHistory, IconMoon, IconShieldCheck, IconTrash } from "@tabler/icons-react-native";
import { AppBanner, AppButton, AppCard, AppPill, AppScreen, AppText, ButtonLabel, ThemeToggle } from "@/src/core/ui";
import { spacing, typography, useTheme } from "@/src/core/theme";
import { ApiError, api, type FeedbackCategory } from "@/src/core/api";
import { useNetworkStatus } from "@/src/core/network/useNetworkStatus";
import { clearTripHistory } from "@/src/feature/navigation/tripStore";
import { STATISTICS_POLICY_VERSION } from "@/src/feature/privacy/constants";
import { recordNotification } from "@/src/feature/notifications/notificationStore";
import { useMapPreferences } from "@/src/feature/map/map-preferences";

const deletionOptions = [
  { value: "GPS_OBSERVATIONS", label: "Observations de trafic" },
  { value: "INCIDENT_CONTRIBUTIONS", label: "Contributions aux incidents" },
  { value: "RECOMMENDATIONS", label: "Recommandations" },
] as const;
const feedbackCategories: { value: FeedbackCategory; label: string }[] = [
  { value: "GPS_IMPRECIS", label: "GPS imprécis" },
  { value: "ITINERAIRE_INCORRECT", label: "Itinéraire incorrect" },
  { value: "NAVIGATION", label: "Navigation" },
  { value: "AUTRE", label: "Autre" },
];

type Consent = { granted: boolean | null; decidedAt: string | null; policyVersion: string | null };
type DeletionRequest = { id: string; status: "EN_COURS" | "CONFIRMEE" | "ECHEC"; types: string[] };

export default function ProfileScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { displayMode, loading: mapModeLoading, error: mapModeError, setDisplayMode } = useMapPreferences();
  const { isOffline } = useNetworkStatus();
  const [consent, setConsent] = useState<Consent | null>(null);
  const [consentLoading, setConsentLoading] = useState(true);
  const [savingConsent, setSavingConsent] = useState(false);
  const [deletionRequests, setDeletionRequests] = useState<DeletionRequest[]>([]);
  const [loadingDeletions, setLoadingDeletions] = useState(true);
  const [screenError, setScreenError] = useState<string | null>(null);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackCategory, setFeedbackCategory] = useState<FeedbackCategory>("AUTRE");
  const [feedbackDescription, setFeedbackDescription] = useState("");
  const [feedbackSending, setFeedbackSending] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [deletionOpen, setDeletionOpen] = useState(false);
  const [selectedDeletionTypes, setSelectedDeletionTypes] = useState<string[]>(deletionOptions.map((option) => option.value));
  const [deletionKey, setDeletionKey] = useState(() => Crypto.randomUUID());
  const [deletionSending, setDeletionSending] = useState(false);
  const [deletionError, setDeletionError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    const loadConsent = async () => {
      try {
        const result = await api.getStatisticsConsent();
        if (active) setConsent(result.statistics);
      } catch (cause) {
        if (active) setScreenError(cause instanceof ApiError ? cause.message : "Le consentement n’a pas pu être chargé.");
      } finally {
        if (active) setConsentLoading(false);
      }
    };
    void loadConsent();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const loadDeletionRequests = async () => {
      try {
        const result = await api.listDeletionRequests();
        if (active) setDeletionRequests(result.requests);
      } catch (cause) {
        if (active) setScreenError(cause instanceof ApiError ? cause.message : "Les demandes de suppression n’ont pas pu être chargées.");
      } finally {
        if (active) setLoadingDeletions(false);
      }
    };
    void loadDeletionRequests();
    return () => {
      active = false;
    };
  }, []);

  const changeConsent = async (granted: boolean) => {
    setSavingConsent(true);
    setScreenError(null);
    try {
      const result = await api.setStatisticsConsent(granted, STATISTICS_POLICY_VERSION);
      setConsent(result.statistics);
    } catch (cause) {
      setScreenError(cause instanceof ApiError ? cause.message : "Votre choix n’a pas pu être enregistré.");
    } finally {
      setSavingConsent(false);
    }
  };

  const confirmLocalTripDeletion = () => {
    Alert.alert(
      "Effacer l’historique local",
      "Cette action supprimera les résumés de trajets enregistrés sur cet appareil.",
      [
        { text: "Annuler", style: "cancel" },
        { text: "Effacer", style: "destructive", onPress: () => void deleteLocalTrips() },
      ],
    );
  };

  const sendFeedback = async () => {
    const description = feedbackDescription.trim();
    if (description.length < 3) {
      setFeedbackError("Décrivez votre retour en au moins 3 caractères.");
      return;
    }
    setFeedbackSending(true);
    setFeedbackError(null);
    setFeedbackMessage(null);
    try {
      await api.submitFeedback({ category: feedbackCategory, description });
      setFeedbackMessage("Votre retour a été transmis. Merci de nous aider à améliorer Ambotaka.");
      setFeedbackDescription("");
      setFeedbackOpen(false);
    } catch (cause) {
      setFeedbackError(cause instanceof ApiError ? cause.message : "Votre retour n’a pas pu être transmis.");
    } finally {
      setFeedbackSending(false);
    }
  };

  const submitDeletionRequest = async () => {
    if (selectedDeletionTypes.length === 0 || isOffline) return;
    setDeletionSending(true);
    setDeletionError(null);
    try {
      const result = await api.createDeletionRequest(deletionKey, selectedDeletionTypes);
      setDeletionRequests((requests) => [result.request, ...requests.filter((request) => request.id !== result.request.id)]);
      void recordNotification({
        eventKey: `privacy-deletion:${result.request.id}`,
        category: "PRIVACY",
        title: "Demande de suppression créée",
        message: "Le suivi de votre demande est disponible dans votre profil.",
        target: { screen: "profile" },
      }).catch((cause: unknown) => {
        setScreenError(cause instanceof Error
          ? `Demande créée, mais notification non enregistrée : ${cause.message}`
          : "Demande créée, mais la notification n’a pas pu être enregistrée.");
      });
      setDeletionOpen(false);
    } catch (cause) {
      setDeletionError(cause instanceof ApiError ? cause.message : "La demande de suppression n’a pas pu être transmise.");
    } finally {
      setDeletionSending(false);
    }
  };

  const deleteLocalTrips = async () => {
    try {
      await clearTripHistory();
      setScreenError(null);
    } catch (cause) {
      setScreenError(cause instanceof Error ? cause.message : "L’historique local n’a pas pu être supprimé.");
    }
  };

  const toggleDeletionType = (type: string) => {
    setSelectedDeletionTypes((selected) => selected.includes(type)
      ? selected.filter((item) => item !== type)
      : [...selected, type]);
  };

  return (
    <AppScreen scroll contentStyle={styles.content}>
      <View style={styles.header}>
        <View style={styles.title}>
          <AppText variant="heading">Profil</AppText>
          <AppText variant="muted">Préférences, confidentialité et assistance</AppText>
        </View>
      </View>
      {screenError ? <AppBanner tone="danger" title="Action impossible" message={screenError} /> : null}
      {mapModeError ? <AppBanner tone="danger" title="Préférence de carte indisponible" message={mapModeError} /> : null}
      {isOffline ? <AppBanner title="Vous êtes hors connexion" message="Les préférences nécessitent une connexion au serveur." /> : null}

      <AppCard>
        <AppText variant="title">Mode invité</AppText>
        <AppText variant="muted">
          Aucun compte n’est nécessaire. Vos historiques et notifications restent enregistrés sur cet appareil.
        </AppText>
      </AppCard>

      <AppCard>
        <View style={styles.row}>
          <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
            <IconShieldCheck size={21} color={colors.primary} />
          </View>
          <View style={styles.settingCopy}>
            <AppText style={styles.settingTitle}>Contribuer aux statistiques</AppText>
            <AppText variant="muted">Autoriser l’envoi d’observations de trafic pendant la navigation active.</AppText>
          </View>
          <Switch
            accessibilityLabel="Consentement aux statistiques"
            disabled={consentLoading || savingConsent || consent === null || isOffline}
            onValueChange={(granted) => void changeConsent(granted)}
            trackColor={{ true: colors.primary }}
            value={consent?.granted === true}
          />
        </View>
        <AppText variant="muted">
          Ce choix est indépendant de l’autorisation GPS. Vous pouvez le modifier à tout moment.
          {consentLoading ? " Chargement…" : consent?.decidedAt ? ` Dernière décision : ${new Date(consent.decidedAt).toLocaleDateString("fr-FR")}.` : ""}
        </AppText>
      </AppCard>

      <View style={[styles.setting, { backgroundColor: colors.surface }]}>
        <IconMoon color={colors.primary} size={20} />
        <AppText style={styles.settingCopy}>Thème clair ou sombre</AppText>
        <ThemeToggle />
      </View>

      <AppCard>
        <AppText variant="title">Style de carte</AppText>
        <AppText variant="muted">Choisissez une carte classique ou une vue inclinée avec les bâtiments en 3D.</AppText>
        {([
          { value: "liberty", label: "Liberty", description: "Carte classique OpenFreeMap" },
          { value: "3d", label: "3D", description: "Bâtiments extrudés et vue inclinée" },
        ] as const).map((option) => (
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ checked: displayMode === option.value, disabled: mapModeLoading }}
            disabled={mapModeLoading}
            key={option.value}
            onPress={() => {
              void setDisplayMode(option.value).catch((cause: unknown) => {
                setScreenError(cause instanceof Error
                  ? `Le mode de carte n’a pas pu être enregistré : ${cause.message}`
                  : "Le mode de carte n’a pas pu être enregistré.");
              });
            }}
            style={[styles.mapModeRow, { borderColor: colors.line }]}
          >
            <View style={styles.settingCopy}>
              <AppText style={styles.settingTitle}>{option.label}</AppText>
              <AppText variant="muted">{option.description}</AppText>
            </View>
            <AppPill tone={displayMode === option.value ? "blue" : "neutral"}>
              {mapModeLoading ? "Chargement…" : displayMode === option.value ? "Activé" : "Choisir"}
            </AppPill>
          </Pressable>
        ))}
      </AppCard>

      <AppButton variant="outline" onPress={() => router.push("/(tabs)/history")}>
        <View style={styles.buttonRow}>
          <IconHistory size={18} color={colors.primary} />
          <AppText style={[styles.actionLabel, { color: colors.primary }]}>Historique des trajets</AppText>
        </View>
      </AppButton>
      <AppButton variant="outline" onPress={confirmLocalTripDeletion}>
        <View style={styles.buttonRow}>
          <IconTrash size={18} color={colors.primary} />
          <AppText style={[styles.actionLabel, { color: colors.primary }]}>Effacer l’historique local</AppText>
        </View>
      </AppButton>

      <AppCard>
        <AppText variant="title">Confidentialité</AppText>
        <AppText variant="muted">Demandez la suppression des observations ou contributions associées à cet appareil.</AppText>
        {loadingDeletions ? <AppText variant="muted">Chargement des demandes…</AppText> : null}
        {deletionRequests.map((request) => (
          <View key={request.id} style={styles.deletionRow}>
            <AppText style={styles.settingCopy}>{request.types.join(", ")}</AppText>
            <AppPill tone={request.status === "CONFIRMEE" ? "success" : request.status === "ECHEC" ? "danger" : "warning"}>
              {request.status === "CONFIRMEE" ? "Terminée" : request.status === "ECHEC" ? "Échec" : "En cours"}
            </AppPill>
          </View>
        ))}
        <AppButton variant="outline" onPress={() => {
          setSelectedDeletionTypes(deletionOptions.map((option) => option.value));
          setDeletionKey(Crypto.randomUUID());
          setDeletionOpen(true);
        }}>
          Demander la suppression de données
        </AppButton>
      </AppCard>

      {feedbackMessage ? <AppBanner tone="success" title="Retour transmis" message={feedbackMessage} /> : null}
      {feedbackError ? <AppBanner tone="danger" title="Retour non transmis" message={feedbackError} /> : null}
      <AppButton onPress={() => setFeedbackOpen(true)}>
        <ButtonLabel>Envoyer un retour</ButtonLabel>
      </AppButton>
      {__DEV__ ? (
        <AppButton variant="quiet" onPress={() => router.push("/dev-states")}>
          <AppText style={{ color: colors.primary, fontFamily: typography.semibold }}>Ouvrir les états de développement</AppText>
        </AppButton>
      ) : null}

      <Modal transparent animationType="slide" visible={feedbackOpen} onRequestClose={() => setFeedbackOpen(false)}>
        <View style={[styles.backdrop, { backgroundColor: colors.overlay }]}>
          <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
            <AppText variant="title">Votre retour</AppText>
            <View style={styles.choices}>
              {feedbackCategories.map((category) => (
                <Pressable key={category.value} onPress={() => setFeedbackCategory(category.value)}>
                  <AppPill tone={feedbackCategory === category.value ? "blue" : "neutral"}>{category.label}</AppPill>
                </Pressable>
              ))}
            </View>
            <TextInput
              accessibilityLabel="Décrire votre retour"
              maxLength={2000}
              multiline
              onChangeText={setFeedbackDescription}
              placeholder="Décrivez le problème ou votre suggestion…"
              placeholderTextColor={colors.muted}
              style={[styles.textInput, { backgroundColor: colors.background, borderColor: colors.line, color: colors.text }]}
              value={feedbackDescription}
            />
            <AppText variant="muted">{feedbackDescription.length} / 2000</AppText>
            {feedbackError ? <AppBanner tone="danger" title="Envoi impossible" message={feedbackError} /> : null}
            <View style={styles.buttonRow}>
              <AppButton variant="outline" onPress={() => setFeedbackOpen(false)}>Annuler</AppButton>
              <AppButton disabled={feedbackSending} onPress={() => void sendFeedback()}>
                <ButtonLabel>{feedbackSending ? "Envoi…" : "Transmettre"}</ButtonLabel>
              </AppButton>
            </View>
          </View>
        </View>
      </Modal>

      <Modal transparent animationType="slide" visible={deletionOpen} onRequestClose={() => setDeletionOpen(false)}>
        <View style={[styles.backdrop, { backgroundColor: colors.overlay }]}>
          <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
            <AppText variant="title">Supprimer des données</AppText>
            <AppText variant="muted">Choisissez les données à supprimer du serveur. L’historique des trajets enregistré uniquement sur cet appareil se supprime séparément.</AppText>
            {isOffline ? <AppBanner title="Connexion requise" message="Reconnectez-vous au serveur pour envoyer une demande de suppression." /> : null}
            {deletionError ? <AppBanner tone="danger" title="Demande non transmise" message={deletionError} /> : null}
            {deletionOptions.map((option) => {
              const selected = selectedDeletionTypes.includes(option.value);
              return (
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: selected }}
                  key={option.value}
                  onPress={() => toggleDeletionType(option.value)}
                  style={[styles.choiceRow, { borderColor: colors.line }]}
                >
                  <AppText style={styles.settingCopy}>{option.label}</AppText>
                  <AppPill tone={selected ? "blue" : "neutral"}>{selected ? "Sélectionné" : "Non sélectionné"}</AppPill>
                </Pressable>
              );
            })}
            <View style={styles.buttonRow}>
              <AppButton variant="outline" onPress={() => setDeletionOpen(false)}>Annuler</AppButton>
              <AppButton disabled={deletionSending || isOffline || selectedDeletionTypes.length === 0} onPress={() => void submitDeletionRequest()}>
                <ButtonLabel>{deletionSending ? "Envoi…" : "Confirmer la demande"}</ButtonLabel>
              </AppButton>
            </View>
          </View>
        </View>
      </Modal>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg },
  header: { alignItems: "center", flexDirection: "row", gap: spacing.md },
  title: { flex: 1, gap: 3 },
  row: { alignItems: "center", flexDirection: "row", gap: spacing.md },
  icon: { alignItems: "center", borderRadius: 13, height: 44, justifyContent: "center", width: 44 },
  settingCopy: { flex: 1, fontFamily: typography.semibold },
  settingTitle: { fontFamily: typography.semibold },
  setting: { alignItems: "center", borderRadius: 15, flexDirection: "row", gap: 10, padding: 12 },
  mapModeRow: { alignItems: "center", borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: "row", gap: spacing.md, minHeight: 58, paddingVertical: spacing.sm },
  buttonRow: { alignItems: "center", flexDirection: "row", gap: spacing.sm },
  actionLabel: { fontFamily: typography.semibold },
  deletionRow: { alignItems: "center", flexDirection: "row", gap: spacing.sm },
  backdrop: { flex: 1, justifyContent: "flex-end" },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, gap: spacing.md, maxHeight: "90%", padding: spacing.xl },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  textInput: { borderRadius: 14, borderWidth: 1, minHeight: 120, padding: spacing.md, textAlignVertical: "top" },
  choiceRow: { alignItems: "center", borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: "row", gap: spacing.md, minHeight: 48, paddingVertical: spacing.xs },
});
