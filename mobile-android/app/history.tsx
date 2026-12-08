import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { radii, spacing, typography, useThemeStyles, useThemeTokens, type ThemeTokens } from '../src/core/theme';
import { formatDistance, formatDuration } from '../src/feature/navigation/format';
import { deleteSummary, listSummaries } from '../src/feature/navigation/session/sessionRepository';
import { TripSummary } from '../src/feature/navigation/session/types';
import { MainTabBar } from '../src/feature/navigation/MainTabBar';

const LABEL = { EN_COURS: 'En cours', TERMINEE: 'Terminée', ANNULEE: 'Annulée', EXPIREE: 'Expirée' } as const;
const fmt = (t: number) => new Date(t).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
type Range = 'all' | '7' | '30';

export default function History() {
  const theme = useThemeTokens();
  const s = useThemeStyles(createStyles);
  const [items, setItems] = useState<TripSummary[]>([]);
  const [selected, setSelected] = useState<TripSummary | null>(null);
  const [query, setQuery] = useState('');
  const [range, setRange] = useState<Range>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setItems(await listSummaries());
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Impossible de charger l’historique.');
    } finally {
      setLoading(false);
    }
  }, []);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const visible = useMemo(() => {
    const cutoff = range === 'all' ? 0 : Date.now() - Number(range) * 24 * 60 * 60 * 1000;
    const term = query.trim().toLocaleLowerCase('fr-FR');
    return items.filter((trip) => {
      const searchable = `${LABEL[trip.finalStatus]} ${fmt(trip.startedAt)} ${fmt(trip.endedAt ?? trip.startedAt)}`.toLocaleLowerCase('fr-FR');
      return trip.startedAt >= cutoff && (!term || searchable.includes(term));
    });
  }, [items, query, range]);

  const remove = (trip: TripSummary) => {
    Alert.alert('Supprimer ce résumé ?', 'Seul ce résumé sera supprimé. Cette action est définitive.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteSummary(trip.id);
            setSelected(null);
            await load();
          } catch (caught) {
            Alert.alert('Suppression impossible', caught instanceof Error ? caught.message : 'Réessayez plus tard.');
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={s.root} edges={['top']}>
      <Text style={s.kicker}>VOS DÉPLACEMENTS</Text>
      <Text style={s.h1}>Historique</Text>
      <TextInput
        accessibilityLabel="Rechercher par date ou statut"
        value={query}
        onChangeText={setQuery}
        placeholder="Rechercher par date ou statut"
        placeholderTextColor={theme.muted}
        style={s.search}
        returnKeyType="search"
      />
      <View style={s.filters}>
        {([
          ['all', 'Tout'],
          ['7', '7 jours'],
          ['30', '30 jours'],
        ] as const).map(([value, label]) => (
          <Pressable
            key={value}
            accessibilityRole="button"
            accessibilityState={{ selected: range === value }}
            onPress={() => setRange(value)}
            style={[s.filter, range === value && s.filterActive]}
          >
            <Text style={[s.filterText, range === value && s.filterTextActive]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      {loading ? (
        <View style={s.state}><ActivityIndicator color={theme.accent} /><Text style={s.muted}>Chargement de l’historique…</Text></View>
      ) : error ? (
        <View style={s.state}><Text style={s.emptyTitle}>Historique indisponible</Text><Text style={s.muted}>{error}</Text><Pressable onPress={() => { void load(); }}><Text style={s.retry}>Réessayer</Text></Pressable></View>
      ) : (
        <FlatList
          data={visible}
          keyExtractor={(trip) => trip.id}
          contentContainerStyle={{ paddingBottom: 92, flexGrow: 1 }}
          ListEmptyComponent={(
            <View style={s.state}>
              <Text style={s.emptyTitle}>{query ? 'Aucun trajet correspondant' : 'Aucun trajet enregistré'}</Text>
              <Text style={s.muted}>{query ? 'Modifiez votre recherche ou effacez-la.' : 'Vos déplacements terminés et enregistrés apparaîtront ici.'}</Text>
              {query ? <Pressable onPress={() => setQuery('')}><Text style={s.retry}>Effacer la recherche</Text></Pressable> : <Pressable onPress={() => router.replace('/')}><Text style={s.retry}>Voir la carte</Text></Pressable>}
            </View>
          )}
          renderItem={({ item }) => (
            <Pressable accessibilityRole="button" onPress={() => setSelected(item)} style={s.card}>
              <View style={s.cardHeader}>
                <Text style={s.status}>{LABEL[item.finalStatus]}</Text>
                <Text style={s.chevron}>›</Text>
              </View>
              <Text style={s.date}>{fmt(item.startedAt)}</Text>
              <View style={s.metrics}>
                <View style={s.metric}><Text style={s.metricValue}>{item.distanceMeters != null ? formatDistance(item.distanceMeters) : '—'}</Text><Text style={s.metricLabel}>Distance</Text></View>
                <View style={s.metric}><Text style={s.metricValue}>{item.effectiveDurationSeconds != null ? formatDuration(item.effectiveDurationSeconds) : '—'}</Text><Text style={s.metricLabel}>Durée effective</Text></View>
              </View>
            </Pressable>
          )}
        />
      )}
      <Modal visible={selected !== null} transparent animationType="slide" onRequestClose={() => setSelected(null)}>
        <View style={s.modalBackdrop}>
          <View style={s.detailSheet}>
            <View style={s.detailHeader}>
              <Pressable accessibilityLabel="Retour à l’historique" style={s.backButton} onPress={() => setSelected(null)}><Text style={s.backText}>‹</Text></Pressable>
              <Text style={s.detailTitle}>Détail du trajet</Text>
            </View>
            {selected && (
              <>
                <View style={s.detailCard}>
                  <Text style={s.status}>{LABEL[selected.finalStatus]} · {fmt(selected.startedAt)}</Text>
                  {selected.endedAt && <Text style={s.muted}>Terminé le {fmt(selected.endedAt)}</Text>}
                  <View style={s.metrics}>
                    <View style={s.metric}><Text style={s.metricValue}>{selected.distanceMeters != null ? formatDistance(selected.distanceMeters) : '—'}</Text><Text style={s.metricLabel}>Distance</Text></View>
                    <View style={s.metric}><Text style={s.metricValue}>{selected.effectiveDurationSeconds != null ? formatDuration(selected.effectiveDurationSeconds) : 'Indisponible'}</Text><Text style={s.metricLabel}>Durée effective</Text></View>
                  </View>
                  {selected.retainUntil && <Text style={s.muted}>Résumé conservé jusqu’au {fmt(selected.retainUntil)}</Text>}
                </View>
                <View style={s.privacyNote}>
                  <Text style={s.noteTitle}>Votre vie privée</Text>
                  <Text style={s.muted}>La trace GPS et le détail de l’itinéraire ne sont pas conservés. Seul ce résumé est disponible sur l’appareil.</Text>
                </View>
                <Pressable style={s.deleteButton} onPress={() => remove(selected)}><Text style={s.deleteText}>Supprimer ce trajet</Text></Pressable>
              </>
            )}
          </View>
        </View>
      </Modal>
      <MainTabBar active="history" />
    </SafeAreaView>
  );
}

const createStyles = (theme: ThemeTokens) => StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg, paddingHorizontal: spacing.lg, paddingTop: spacing.lg },
  kicker: { color: theme.muted, fontSize: typography.sizes.overline, fontWeight: '800', letterSpacing: 1.2, marginTop: spacing.sm },
  h1: { color: theme.navy, ...typography.display, fontWeight: '800', marginBottom: spacing.sm, marginTop: spacing.xs },
  search: { minHeight: 44, paddingHorizontal: spacing.md, borderRadius: radii.md - 1, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.panel, color: theme.text },
  filters: { flexDirection: 'row', gap: spacing.sm, marginVertical: spacing.md },
  filter: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radii.pill, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.panel },
  filterActive: { backgroundColor: theme.accent, borderColor: theme.accent },
  filterText: { color: theme.muted, fontSize: typography.sizes.small, fontWeight: '700' },
  filterTextActive: { color: theme.onAccent },
  card: { backgroundColor: theme.panel, borderColor: theme.border, borderWidth: 1, borderRadius: radii.lg, padding: spacing.regular, marginBottom: spacing.narrow, gap: spacing.xs + 3 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  status: { color: theme.navy, fontWeight: '800' },
  date: { color: theme.muted, fontSize: typography.sizes.small },
  metrics: { flexDirection: 'row', gap: spacing.sm },
  metric: { flex: 1, minHeight: 64, justifyContent: 'center', padding: spacing.narrow, borderRadius: radii.md - 2, backgroundColor: theme.bg },
  metricValue: { color: theme.navy, fontSize: typography.sizes.subtitle, fontWeight: '900' },
  metricLabel: { color: theme.muted, fontSize: typography.sizes.overline, marginTop: spacing.tiny },
  chevron: { color: theme.muted, fontSize: typography.sizes.title },
  muted: { color: theme.muted, fontSize: typography.sizes.small, lineHeight: typography.lineHeights.bodySmall },
  state: { flex: 1, minHeight: 220, alignItems: 'center', justifyContent: 'center', gap: spacing.sm, padding: spacing.xl },
  emptyTitle: { color: theme.navy, fontSize: typography.sizes.subtitleStrong, fontWeight: '800', textAlign: 'center' },
  retry: { color: theme.accent, fontWeight: '800', padding: spacing.narrow },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' },
  detailSheet: { minHeight: '55%', padding: spacing.comfortable, gap: spacing.regular, backgroundColor: theme.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22 },
  detailHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.narrow },
  backButton: { width: 42, height: 42, borderRadius: radii.mdPlus, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.panel },
  backText: { color: theme.text, fontSize: typography.sizes.titleLarge },
  detailTitle: { color: theme.navy, fontSize: typography.sizes.headingStrong, fontWeight: '800' },
  detailCard: { padding: spacing.regular, gap: spacing.narrow, borderWidth: 1, borderColor: theme.border, borderRadius: radii.lgTight, backgroundColor: theme.panel },
  privacyNote: { padding: spacing.regular, gap: spacing.tight, borderRadius: radii.md, backgroundColor: theme.panel },
  noteTitle: { color: theme.navy, fontSize: typography.sizes.helper, fontWeight: '800' },
  deleteButton: { minHeight: 46, justifyContent: 'center', alignItems: 'center', borderRadius: radii.mdPlus, backgroundColor: theme.danger },
  deleteText: { color: theme.onAccent, fontWeight: '800' },
});
