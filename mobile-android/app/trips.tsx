import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { radii, typography, spacing, useThemeStyles, useThemeTokens, type ThemeTokens } from '../src/core/theme';
import { MainTabBar } from '../src/feature/navigation/MainTabBar';
import { loadActiveSession } from '../src/feature/navigation/session/sessionRepository';
import { SessionRecord } from '../src/feature/navigation/session/types';
import { formatDistance, formatDuration } from '../src/feature/navigation/format';

export default function TripsScreen() {
  const theme = useThemeTokens();
  const s = useThemeStyles(createStyles);
  const [active, setActive] = useState<SessionRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const refresh = useCallback(() => { loadActiveSession().then(setActive).finally(() => setLoading(false)); }, []);
  useFocusEffect(refresh);

  return (
    <SafeAreaView style={s.root} edges={['top']}>
      <Text style={s.kicker}>VOS DÉPLACEMENTS</Text>
      <Text style={s.title}>Trajets</Text>
      {loading ? <Text style={s.muted}>Chargement…</Text> : active ? (
        <View style={s.card}>
          <Text style={s.badge}>NAVIGATION {active.operationalState === 'ACTIVE' ? 'EN COURS' : 'INTERROMPUE'}</Text>
          <Text style={s.destination}>Vers {active.destination.name}</Text>
          <Text style={s.muted}>{formatDistance(active.route.distanceMeters)} · durée de référence {formatDuration(active.route.durationSeconds)}</Text>
          <Pressable style={s.primary} onPress={() => router.push({ pathname: '/navigation', params: { id: active.id } })}><Text style={s.primaryText}>Reprendre le trajet</Text></Pressable>
        </View>
      ) : (
        <View style={s.empty}>
          <Text style={s.emptyTitle}>Aucun trajet en cours</Text>
          <Text style={s.muted}>Recherchez une destination sur la carte pour comparer les itinéraires et démarrer un trajet.</Text>
          <Pressable style={s.primary} onPress={() => router.replace('/')}><Text style={s.primaryText}>Planifier un trajet</Text></Pressable>
        </View>
      )}
      <MainTabBar active="trips" />
    </SafeAreaView>
  );
}

const createStyles = (theme: ThemeTokens) => StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg, padding: spacing.comfortable },
  kicker: { color: theme.muted, fontSize: typography.sizes.overline, fontWeight: '800', letterSpacing: 1.2, marginTop: spacing.md },
  title: { color: theme.navy, fontSize: typography.sizes.display, fontWeight: '800', marginTop: spacing.xs, marginBottom: spacing.comfortable },
  card: { gap: spacing.narrow, padding: spacing.comfortable, borderRadius: radii.lg, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.panel },
  badge: { color: theme.success, fontSize: typography.sizes.caption, fontWeight: '900', letterSpacing: 1 },
  destination: { color: theme.navy, fontSize: typography.sizes.titleMedium, fontWeight: '800' },
  muted: { color: theme.muted, fontSize: typography.sizes.body, lineHeight: typography.lineHeights.body },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.regular, paddingBottom: 80 },
  emptyTitle: { color: theme.navy, fontSize: typography.sizes.titleSmall, fontWeight: '800' },
  primary: { backgroundColor: theme.accent, minHeight: 50, borderRadius: radii.md, paddingHorizontal: spacing.comfortable, alignItems: 'center', justifyContent: 'center', marginTop: spacing.sm },
  primaryText: { color: theme.onAccent, fontWeight: '800', fontSize: typography.sizes.bodyStrong },
});
