import { Redirect, useRouter, type Href } from "expo-router";
import { StyleSheet, View } from "react-native";
import { AppButton, AppScreen, AppText } from "@/src/core/ui";
import { spacing, typography, useTheme } from "@/src/core/theme";

export default function DevelopmentStatesScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  if (!__DEV__) return <Redirect href="/" />;

  const sections = [
    {
      title: "Onboarding",
      states: [
        { label: "Découverte · 1", path: "/(onboarding)/discovery/0" as Href },
        { label: "Découverte · 2", path: "/(onboarding)/discovery/1" as Href },
        { label: "Découverte · 3", path: "/(onboarding)/discovery/2" as Href },
        { label: "Permission refusée", path: "/(onboarding)/permissions?demo=denied" as Href },
      ],
    },
    {
      title: "Carte",
      states: [
        { label: "Carte · normale", path: "/(tabs)/map" as Href },
        { label: "Carte · segment", path: "/(tabs)/map?demo=segment" as Href },
        { label: "Carte · hors connexion", path: "/(tabs)/map?demo=offline" as Href },
        { label: "Carte · position indisponible", path: "/(tabs)/map?demo=nopos" as Href },
        { label: "Carte · trafic indisponible", path: "/(tabs)/map?demo=notraffic" as Href },
      ],
    },
    {
      title: "Destination et itinéraires",
      states: [
        { label: "Destinations récentes", path: "/destination" as Href },
        { label: "Suggestions", path: "/destination?demo=typing" as Href },
        { label: "Recherche en cours", path: "/destination?demo=loading" as Href },
        { label: "Aucun résultat", path: "/destination?demo=none" as Href },
        { label: "Recherche indisponible", path: "/destination?demo=unavailable" as Href },
        { label: "Hors connexion", path: "/destination?demo=offline" as Href },
        { label: "Itinéraires proposés", path: "/routes?place=Lac%20Anosy" as Href },
        { label: "Aucun itinéraire", path: "/routes?demo=none" as Href },
        { label: "Calcul impossible", path: "/routes?demo=error" as Href },
      ],
    },
    {
      title: "Navigation",
      states: [
        { label: "Navigation active", path: "/navigation" as Href },
        { label: "Alerte trafic", path: "/navigation?demo=traffic" as Href },
        { label: "GPS imprécis", path: "/navigation?demo=gps" as Href },
        { label: "Reprise possible", path: "/navigation?demo=resume" as Href },
        { label: "Reprise impossible", path: "/navigation?demo=cantresume" as Href },
        { label: "Alternative expirée", path: "/navigation?demo=stale" as Href },
        { label: "Alternative acceptée", path: "/navigation?demo=rerouted" as Href },
        { label: "Navigation interrompue", path: "/navigation-interrupted" as Href },
        { label: "Résumé complet", path: "/trip-summary" as Href },
        { label: "Résumé avant l’arrivée", path: "/trip-summary?type=early" as Href },
        { label: "Résumé partiel", path: "/trip-summary?type=partial" as Href },
      ],
    },
    {
      title: "Signalement",
      states: [
        { label: "Formulaire", path: "/report" as Href },
        { label: "GPS refusé", path: "/report-location?demo=denied" as Href },
        { label: "Position approximative", path: "/report-location?demo=approx" as Href },
        { label: "Carte indisponible", path: "/report-location?demo=unavailable" as Href },
        { label: "Récapitulatif · envoi échoué", path: "/report-review?category=Accident&location=Tunnel%20d%E2%80%99Ambanidia&demo=error" as Href },
        { label: "Envoi confirmé", path: "/report-sent?category=Accident&location=Tunnel%20d%E2%80%99Ambanidia" as Href },
      ],
    },
    {
      title: "Historique",
      states: [
        { label: "Liste", path: "/(tabs)/history" as Href },
        { label: "Vide", path: "/(tabs)/history?demo=empty" as Href },
        { label: "Chargement", path: "/(tabs)/history?demo=loading" as Href },
        { label: "Erreur", path: "/(tabs)/history?demo=error" as Href },
        { label: "Aucun résultat", path: "/(tabs)/history?demo=nomatch" as Href },
        { label: "Détail", path: "/history/t1" as Href },
        { label: "Carte indisponible", path: "/history/t1?demo=map-error" as Href },
        { label: "Trajet introuvable", path: "/history/not-found?demo=notfound" as Href },
        { label: "Trajet expiré", path: "/history/t4" as Href },
      ],
    },
    {
      title: "Incidents",
      states: [
        { label: "Liste normale", path: "/(tabs)/incidents" as Href },
        { label: "Chargement", path: "/(tabs)/incidents?demo=loading" as Href },
        { label: "Hors connexion", path: "/(tabs)/incidents?demo=offline" as Href },
        { label: "Erreur", path: "/(tabs)/incidents?demo=error" as Href },
        { label: "État expiré", path: "/(tabs)/incidents?demo=expired" as Href },
        { label: "Détail", path: "/incident/accident" as Href },
        { label: "Détail hors connexion", path: "/incident/accident?demo=offline" as Href },
        { label: "Détail expiré", path: "/incident/accident?demo=expired" as Href },
      ],
    },
  ];

  return (
    <AppScreen scroll contentStyle={styles.content}>
      <View style={styles.heading}>
        <AppText variant="heading">États de développement</AppText>
        <AppText variant="muted">Accès réservé à __DEV__ pour vérifier les variantes de la maquette.</AppText>
      </View>
      {sections.map((section) => (
        <View key={section.title} style={styles.section}>
          <AppText variant="label">{section.title.toLocaleUpperCase("fr")}</AppText>
          {section.states.map((state) => (
            <AppButton
              key={state.label}
              variant="outline"
              onPress={() => router.push(state.path)}
            >
              <AppText style={{ color: colors.primary, fontFamily: typography.semibold }}>{state.label}</AppText>
            </AppButton>
          ))}
        </View>
      ))}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg },
  heading: { gap: spacing.xs },
  section: { gap: spacing.sm },
});
