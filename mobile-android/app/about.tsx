import { router } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MAP_ATTRIBUTION } from '../src/core/config';
import { radii, typography, spacing, useThemeStyles, type ThemeTokens } from '../src/core/theme';

export default function About() {
  const s = useThemeStyles(createStyles);
  return (
    <SafeAreaView style={s.root} edges={['top']}>
      <ScrollView contentContainerStyle={s.content}>
        <Pressable onPress={() => router.back()}><Text style={s.back}>‹ Profil</Text></Pressable>
        <View style={s.hero}><Text style={s.brand}>A</Text><Text style={s.title}>Ambotaka</Text><Text style={s.subtitle}>Votre copilote à Antananarivo</Text><Text style={s.version}>Version 0.1.0</Text></View>
        <View style={s.card}>
          <Text style={s.label}>À propos</Text>
          <Text style={s.body}>Ambotaka aide à visualiser les conditions de circulation, comparer des itinéraires et partager des incidents routiers à Antananarivo.</Text>
        </View>
        <View style={s.card}>
          <Text style={s.label}>Informations de trafic</Text>
          <Text style={s.body}>Les informations affichées dépendent des données disponibles. Les estimations simulées sont identifiées dans l’application et ne constituent pas une mesure réelle du trafic.</Text>
        </View>
        <View style={s.card}>
          <Text style={s.label}>Carte</Text>
          <Text style={s.body}>{MAP_ATTRIBUTION || 'Sources cartographiques configurées par l’application.'}</Text>
        </View>
        <Pressable onPress={() => router.push('/privacy')}><Text style={s.link}>Confidentialité et données</Text></Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (theme: ThemeTokens) => StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  content: { padding: spacing.comfortable, gap: spacing.regular },
  back: { color: theme.accent, fontWeight: '800', paddingVertical: spacing.tight },
  hero: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xxl },
  brand: { width: 58, height: 58, borderRadius: radii.xlSmall, overflow: 'hidden', backgroundColor: theme.accent, color: theme.onAccent, textAlign: 'center', textAlignVertical: 'center', fontSize: typography.sizes.icon, fontWeight: '900' },
  title: { color: theme.navy, fontSize: typography.sizes.titleLarge, fontWeight: '900' },
  subtitle: { color: theme.muted, fontSize: typography.sizes.body },
  version: { color: theme.muted, fontSize: typography.sizes.caption },
  card: { padding: spacing.lg, gap: spacing.sm, borderRadius: radii.lgPlus, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.panel },
  label: { color: theme.navy, fontSize: typography.sizes.body, fontWeight: '800' },
  body: { color: theme.muted, fontSize: typography.sizes.helper, lineHeight: typography.lineHeights.helper },
  link: { color: theme.accent, fontWeight: '700', textAlign: 'center', padding: spacing.sm },
});
