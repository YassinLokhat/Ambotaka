import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { radii, typography, spacing, useThemeStyles, useThemeTokens, type ThemeTokens } from '../src/core/theme';
import { getInstallationId } from '../src/core/installation';

export default function PersonalInfo() {
  const theme = useThemeTokens();
  const s = useThemeStyles(createStyles);
  const [installation, setInstallation] = useState<string | null>(null);
  const [error, setError] = useState('');
  const load = () => {
    setError('');
    void getInstallationId().then((id) => setInstallation(`${id.slice(0, 8)}…`)).catch((caught: unknown) => {
      setError(caught instanceof Error ? caught.message : 'Les informations de profil sont indisponibles.');
    });
  };
  useEffect(load, []);

  return (
    <SafeAreaView style={s.root} edges={['top']}>
      <ScrollView contentContainerStyle={s.content}>
        <Pressable onPress={() => router.back()}><Text style={s.back}>‹ Profil</Text></Pressable>
        <Text style={s.title}>Informations personnelles</Text>
        <View style={s.hero}><Text style={s.heroLabel}>MODE INVITÉ</Text><Text style={s.heroTitle}>Aucun compte connecté</Text><Text style={s.body}>Ambotaka ne demande pas de nom, d’adresse e-mail ni de numéro de téléphone pour utiliser la carte et les itinéraires.</Text></View>
        <View style={s.card}>
          <Text style={s.label}>Identifiant de cette installation</Text>
          {installation ? <Text style={s.value}>{installation}</Text> : error ? <Text style={s.error}>{error}</Text> : <ActivityIndicator color={theme.accent} />}
          {error ? <Pressable onPress={load}><Text style={s.action}>Réessayer</Text></Pressable> : null}
          <Text style={s.body}>Cet identifiant technique permet au serveur de rattacher vos actions à cette installation. Il ne révèle pas votre identité.</Text>
        </View>
        <View style={s.card}>
          <Text style={s.label}>Données sur cet appareil</Text>
          <Text style={s.body}>Les préférences et les résumés de trajets sont enregistrés localement. Les traces GPS complètes ne sont pas conservées dans l’historique.</Text>
          <Pressable onPress={() => router.push('/privacy')}><Text style={s.action}>Gérer mes données</Text></Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (theme: ThemeTokens) => StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  content: { padding: spacing.comfortable, gap: spacing.regular },
  back: { color: theme.accent, fontWeight: '800', paddingVertical: spacing.tight },
  title: { color: theme.navy, fontSize: typography.sizes.pageTitle, lineHeight: typography.lineHeights.titleLarge, fontWeight: '800' },
  hero: { padding: spacing.comfortable, gap: spacing.sm, borderRadius: radii.lg, backgroundColor: theme.panel, borderWidth: 1, borderColor: theme.border },
  heroLabel: { color: theme.accent, fontSize: typography.sizes.overline, fontWeight: '900', letterSpacing: 1 },
  heroTitle: { color: theme.navy, fontSize: typography.sizes.heading, fontWeight: '800' },
  card: { padding: spacing.lg, gap: spacing.sm, borderRadius: radii.lgPlus, backgroundColor: theme.panel, borderWidth: 1, borderColor: theme.border },
  label: { color: theme.navy, fontSize: typography.sizes.body, fontWeight: '800' },
  value: { color: theme.text, fontSize: typography.sizes.bodyStrong, fontWeight: '700' },
  body: { color: theme.muted, fontSize: typography.sizes.helper, lineHeight: typography.lineHeights.helper },
  action: { color: theme.accent, fontWeight: '800', paddingVertical: spacing.tight },
  error: { color: theme.danger, fontSize: typography.sizes.helper },
});
