import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api, Incident } from '../src/core/api';
import { DEFAULT_CENTER } from '../src/core/config';
import { readSetting, writeSetting } from '../src/core/localSettings';
import { radii, typography, spacing, useThemeStyles, useThemeTokens, type ThemeTokens } from '../src/core/theme';
import { TYPE_LABEL, STATUS_LABEL } from '../src/feature/incidents/labels';
import { MainTabBar } from '../src/feature/navigation/MainTabBar';

export default function NotificationsScreen() {
  const theme = useThemeTokens();
  const s = useThemeStyles(createStyles);
  const center = DEFAULT_CENTER;
  const [items, setItems] = useState<Incident[]>([]);
  const [readIds, setReadIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const load = useCallback(async (refresh = false) => {
    refresh ? setRefreshing(true) : setLoading(true);
    setError('');
    try {
      const [response, read] = await Promise.all([
        api.listIncidents(center.lat, center.lon, 12_000),
        readSetting<string[]>('notification.read.incidents', []),
      ]);
      setItems(response.incidents);
      setReadIds(read);
    } catch (e) { setError(e instanceof Error ? e.message : 'Impossible de charger les alertes.'); }
    finally { setLoading(false); setRefreshing(false); }
  }, [center.lat, center.lon]);
  useEffect(() => { void load(); }, [load]);
  const unread = useMemo(() => items.filter((item) => !readIds.includes(item.id)).length, [items, readIds]);
  const markAllRead = async () => { const ids = items.map((item) => item.id); setReadIds(ids); await writeSetting('notification.read.incidents', ids); };

  return (
    <SafeAreaView style={s.root} edges={['top']}>
      <View style={s.header}><View><Text style={s.kicker}>ÉVÉNEMENTS SERVEUR</Text><Text style={s.title}>Notifications</Text></View><Pressable disabled={!unread} onPress={() => { void markAllRead(); }}><Text style={[s.mark, !unread && { opacity: 0.4 }]}>Tout lire</Text></Pressable></View>
      <Text style={s.subtitle}>Les incidents actifs transmis par le backend apparaissent ici. {unread ? `${unread} non lu(s).` : ''}</Text>
      {loading ? <View style={s.center}><ActivityIndicator color={theme.accent} /><Text style={s.muted}>Chargement…</Text></View> : error ? (
        <View style={s.center}><Text style={s.error}>{error}</Text><Pressable onPress={() => { void load(); }}><Text style={s.retry}>Réessayer</Text></Pressable></View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 100, flexGrow: 1 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { void load(true); }} tintColor={theme.accent} />}
          ListEmptyComponent={<View style={s.empty}><Text style={s.emptyTitle}>Aucun nouvel événement</Text><Text style={s.muted}>Les incidents reçus du serveur apparaîtront ici.</Text></View>}
          renderItem={({ item }) => {
            const isRead = readIds.includes(item.id);
            return <Pressable style={[s.card, !isRead && s.cardUnread]} onPress={async () => {
              const next = [...readIds, item.id];
              setReadIds(next);
              await writeSetting('notification.read.incidents', next);
            }}>
              <View style={[s.dot, { backgroundColor: item.status === 'CONFIRME' ? theme.danger : theme.warning }]} />
              <View style={{ flex: 1, gap: 4 }}><Text style={s.cardTitle}>{TYPE_LABEL[item.type]}</Text><Text style={s.muted}>{STATUS_LABEL[item.status]} · {new Date(item.updatedAt).toLocaleString('fr-FR')}</Text>{item.description ? <Text style={s.description}>{item.description}</Text> : null}</View>
              {!isRead && <Text style={s.unread}>NOUVEAU</Text>}
            </Pressable>;
          }}
        />
      )}
      <MainTabBar active="profile" />
    </SafeAreaView>
  );
}

const createStyles = (theme: ThemeTokens) => StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: spacing.comfortable, paddingTop: spacing.md },
  kicker: { color: theme.muted, fontSize: typography.sizes.overline, fontWeight: '800', letterSpacing: 1.2 },
  title: { color: theme.navy, fontSize: typography.sizes.display, fontWeight: '800', marginTop: spacing.tiny },
  mark: { color: theme.accent, fontWeight: '800', padding: spacing.sm },
  subtitle: { color: theme.muted, fontSize: typography.sizes.helper, lineHeight: typography.lineHeights.helper, marginHorizontal: spacing.comfortable, marginTop: spacing.sm, marginBottom: spacing.tight },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xxl, gap: spacing.md },
  muted: { color: theme.muted, fontSize: typography.sizes.small, lineHeight: typography.lineHeights.bodySmall },
  error: { color: theme.danger, textAlign: 'center' },
  retry: { color: theme.accent, fontWeight: '800', padding: spacing.md },
  empty: { flex: 1, minHeight: 240, justifyContent: 'center', alignItems: 'center', gap: spacing.sm },
  emptyTitle: { color: theme.navy, fontSize: typography.sizes.heading, fontWeight: '800' },
  card: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.narrow, borderWidth: 1, borderColor: theme.border, borderRadius: radii.lgTight, padding: spacing.regular, backgroundColor: theme.panel },
  cardUnread: { borderColor: theme.highlightBorder, backgroundColor: theme.highlightSurface },
  dot: { width: 9, height: 9, borderRadius: radii.dot, marginTop: spacing.xsPlus },
  cardTitle: { color: theme.navy, fontSize: typography.sizes.body, fontWeight: '800' },
  description: { color: theme.text, fontSize: typography.sizes.small, lineHeight: typography.lineHeights.small },
  unread: { color: theme.accent, fontSize: typography.sizes.tiny, fontWeight: '900' },
});
