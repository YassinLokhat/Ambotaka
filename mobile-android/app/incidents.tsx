import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api, Incident, IncidentType } from '../src/core/api';
import { DEFAULT_CENTER } from '../src/core/config';
import { radii, typography, spacing, useThemeStyles, useThemeTokens, type ThemeTokens } from '../src/core/theme';
import { useCurrentPosition } from '../src/core/useCurrentPosition';
import { IncidentModal } from '../src/feature/incidents/IncidentModal';
import { ReportModal } from '../src/feature/incidents/ReportModal';
import { TYPE_LABEL, STATUS_LABEL } from '../src/feature/incidents/labels';
import { MainTabBar } from '../src/feature/navigation/MainTabBar';

const TYPES: ({ value: 'TOUS' } | { value: IncidentType })[] = [
  { value: 'TOUS' }, { value: 'ACCIDENT' }, { value: 'EMBOUTEILLAGE' },
  { value: 'ROUTE_BLOQUEE' }, { value: 'TRAVAUX' }, { value: 'DANGER' }, { value: 'AUTRE' },
];

export default function IncidentsScreen() {
  const theme = useThemeTokens();
  const s = useThemeStyles(createStyles);
  const { position } = useCurrentPosition();
  const center = position.status === 'ready' ? position : DEFAULT_CENTER;
  const [items, setItems] = useState<Incident[]>([]);
  const [filter, setFilter] = useState<'TOUS' | IncidentType>('TOUS');
  const [filterOpen, setFilterOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | 'confirmed' | 'checking'>('all');
  const [confidenceFilter, setConfidenceFilter] = useState<'all' | 'low' | 'medium' | 'high'>('all');
  const [periodFilter, setPeriodFilter] = useState<'all' | '24h' | '7d'>('all');
  const [radiusFilter, setRadiusFilter] = useState<1 | 3 | 12>(12);
  const [selected, setSelected] = useState<Incident | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async (pull = false) => {
    if (pull) setRefreshing(true); else setLoading(true);
    setError('');
    try { setItems((await api.listIncidents(center.lat, center.lon, 12_000)).incidents); }
    catch (e) { setError(e instanceof Error ? e.message : 'Impossible de charger les incidents.'); }
    finally { setLoading(false); setRefreshing(false); }
  }, [center.lat, center.lon]);

  React.useEffect(() => { void load(); }, [load]);
  const activeFilters = Number(filter !== 'TOUS') + Number(statusFilter !== 'all') +
    Number(confidenceFilter !== 'all') + Number(periodFilter !== 'all') + Number(radiusFilter !== 12);
  const visible = useMemo(() => items.filter((item) => {
    if (filter !== 'TOUS' && item.type !== filter) return false;
    if (statusFilter === 'confirmed' && item.status !== 'CONFIRME') return false;
    if (statusFilter === 'checking' && item.status !== 'DETECTE' && item.status !== 'EN_COURS') return false;
    if (confidenceFilter === 'low' && item.confidence >= 0.4) return false;
    if (confidenceFilter === 'medium' && (item.confidence < 0.4 || item.confidence >= 0.7)) return false;
    if (confidenceFilter === 'high' && item.confidence < 0.7) return false;
    if (periodFilter !== 'all') {
      const maxAge = periodFilter === '24h' ? 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000;
      const startedAt = new Date(item.startedAt).getTime();
      if (!Number.isFinite(startedAt) || Date.now() - startedAt > maxAge) return false;
    }
    return radiusFilter === 12 || (item.distanceMeters != null && item.distanceMeters <= radiusFilter * 1000);
  }), [confidenceFilter, filter, items, periodFilter, radiusFilter, statusFilter]);
  const resetFilters = () => {
    setFilter('TOUS');
    setStatusFilter('all');
    setConfidenceFilter('all');
    setPeriodFilter('all');
    setRadiusFilter(12);
  };
  const upsert = (incident: Incident) => setItems((current) => [incident, ...current.filter((item) => item.id !== incident.id)]);

  return (
    <SafeAreaView style={s.root} edges={['top']}>
      <View style={s.header}>
        <View><Text style={s.kicker}>ANTANANARIVO</Text><Text style={s.title}>Incidents</Text></View>
        <Pressable accessibilityRole="button" style={s.reportButton} onPress={() => setReportOpen(true)}><Ionicons name="add" size={20} color={theme.onAccent} /><Text style={s.reportText}>Signaler</Text></Pressable>
      </View>
      <Text style={s.subtitle}>Événements routiers transmis par les conducteurs.</Text>
      <Pressable style={s.filterButton} onPress={() => setFilterOpen(true)}>
        <Ionicons name="options-outline" size={17} color={theme.text} />
        <Text style={s.filterButtonText}>Filtres{activeFilters > 0 ? ` · ${activeFilters}` : ''}</Text>
      </Pressable>
      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        style={s.filters}
        contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}
        data={TYPES}
        keyExtractor={(item) => item.value}
        renderItem={({ item }) => {
          const value = item.value;
          const label = value === 'TOUS' ? 'Tous' : TYPE_LABEL[value];
          return <Pressable onPress={() => setFilter(value)} style={[s.chip, filter === value && s.chipActive]}><Text style={[s.chipText, filter === value && s.chipTextActive]}>{label}</Text></Pressable>;
        }}
      />
      {position.status === 'denied' && <Text style={s.info}>Localisation désactivée : les incidents sont affichés autour d’Antananarivo.</Text>}
      {loading ? <View style={s.center}><ActivityIndicator color={theme.accent} /><Text style={s.muted}>Chargement des incidents…</Text></View> : error ? (
        <View style={s.center}><Text style={s.error}>{error}</Text><Pressable style={s.retry} onPress={() => { void load(); }}><Text style={s.retryText}>Réessayer</Text></Pressable></View>
      ) : (
        <FlatList
          data={visible}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 16, paddingBottom: 100, gap: 10, flexGrow: 1 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { void load(true); }} tintColor={theme.accent} />}
          ListEmptyComponent={(
            <View style={s.empty}>
              <Text style={s.emptyIcon}>✓</Text>
              <Text style={s.emptyTitle}>{activeFilters > 0 ? 'Aucun incident correspondant' : 'Aucun incident signalé'}</Text>
              <Text style={s.muted}>{activeFilters > 0 ? 'Modifiez les critères ou réinitialisez les filtres.' : 'Les incidents reçus du serveur apparaîtront ici.'}</Text>
              {activeFilters > 0 && <Pressable onPress={resetFilters}><Text style={s.clearFilters}>Réinitialiser les filtres</Text></Pressable>}
            </View>
          )}
          renderItem={({ item }) => (
            <Pressable style={s.card} onPress={() => setSelected(item)}>
              <View style={[s.incidentIcon, { backgroundColor: item.status === 'CONFIRME' ? '#FCE8E7' : theme.warningSurface }]}>
                <Ionicons name="alert-circle-outline" size={20} color={item.status === 'CONFIRME' ? theme.danger : theme.warningText} />
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={s.cardTitle}>{TYPE_LABEL[item.type]}</Text>
                <Text style={s.muted}>{STATUS_LABEL[item.status]} · mis à jour {new Date(item.updatedAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</Text>
                {item.description ? <Text style={s.description} numberOfLines={2}>{item.description}</Text> : null}
                <Text style={s.confidence}>Confiance {Math.round(item.confidence * 100)} % · {item.reporterCount} signalement(s)</Text>
              </View>
              <Text style={s.chevron}>›</Text>
            </Pressable>
          )}
        />
      )}
      {notice ? <Text style={s.notice}>{notice}</Text> : null}
      <Modal visible={filterOpen} transparent animationType="slide" onRequestClose={() => setFilterOpen(false)}>
        <View style={s.filterBackdrop}>
          <View style={s.filterSheet}>
            <View style={s.filterHeader}><Text style={s.filterTitle}>Filtres</Text><Pressable onPress={() => setFilterOpen(false)}><Text style={s.close}>✕</Text></Pressable></View>
            <Text style={s.filterLabel}>CATÉGORIE</Text>
            <View style={s.optionRow}>
              {TYPES.map((item) => {
                const value = item.value;
                const label = value === 'TOUS' ? 'Tous' : TYPE_LABEL[value];
                return <Pressable key={value} onPress={() => setFilter(value)} style={[s.option, filter === value && s.optionActive]}><Text style={[s.optionText, filter === value && s.optionTextActive]}>{label}</Text></Pressable>;
              })}
            </View>
            <Text style={s.filterLabel}>STATUT</Text>
            <View style={s.optionRow}>
              {([['all', 'Tous'], ['confirmed', 'Confirmés'], ['checking', 'À vérifier']] as const).map(([value, label]) => (
                <Pressable key={value} onPress={() => setStatusFilter(value)} style={[s.option, statusFilter === value && s.optionActive]}><Text style={[s.optionText, statusFilter === value && s.optionTextActive]}>{label}</Text></Pressable>
              ))}
            </View>
            <Text style={s.filterLabel}>CONFIANCE DES INFORMATIONS</Text>
            <Text style={s.filterHint}>Faible : moins de 40 % · moyenne : 40–69 % · élevée : 70 % et plus</Text>
            <View style={s.optionRow}>
              {([['all', 'Toutes'], ['low', 'Faible'], ['medium', 'Moyenne'], ['high', 'Élevée']] as const).map(([value, label]) => (
                <Pressable key={value} onPress={() => setConfidenceFilter(value)} style={[s.option, confidenceFilter === value && s.optionActive]}><Text style={[s.optionText, confidenceFilter === value && s.optionTextActive]}>{label}</Text></Pressable>
              ))}
            </View>
            <Text style={s.filterLabel}>PÉRIODE</Text>
            <View style={s.optionRow}>
              {([['all', 'Toutes'], ['24h', '24 heures'], ['7d', '7 jours']] as const).map(([value, label]) => (
                <Pressable key={value} onPress={() => setPeriodFilter(value)} style={[s.option, periodFilter === value && s.optionActive]}><Text style={[s.optionText, periodFilter === value && s.optionTextActive]}>{label}</Text></Pressable>
              ))}
            </View>
            <Text style={s.filterLabel}>DISTANCE</Text>
            <View style={s.optionRow}>
              {([1, 3, 12] as const).map((value) => (
                <Pressable key={value} onPress={() => setRadiusFilter(value)} style={[s.option, radiusFilter === value && s.optionActive]}><Text style={[s.optionText, radiusFilter === value && s.optionTextActive]}>{value} km</Text></Pressable>
              ))}
            </View>
            <View style={s.filterActions}>
              <Pressable style={s.resetButton} onPress={resetFilters}><Text style={s.resetText}>Réinitialiser</Text></Pressable>
              <Pressable style={s.applyButton} onPress={() => setFilterOpen(false)}><Text style={s.applyText}>Afficher {visible.length} incident{visible.length === 1 ? '' : 's'}</Text></Pressable>
            </View>
          </View>
        </View>
      </Modal>
      <IncidentModal incident={selected} onClose={() => setSelected(null)} onUpdated={(incident) => { upsert(incident); setSelected(incident); }} />
      <ReportModal
        visible={reportOpen}
        position={position.status === 'ready' && (position.accuracy ?? Infinity) <= 100 ? center : null}
        onClose={() => setReportOpen(false)}
        onDone={(incident, merged) => { upsert(incident); setNotice(merged ? 'Votre signalement a complété un incident proche.' : 'Votre signalement a été envoyé.'); }}
        onQueued={() => { setNotice('Signalement en attente : il sera transmis lorsque la connexion sera rétablie.'); }}
      />
      <MainTabBar active="incidents" />
    </SafeAreaView>
  );
}

const createStyles = (theme: ThemeTokens) => StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  header: { paddingHorizontal: spacing.comfortable, paddingTop: spacing.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  kicker: { color: theme.muted, fontSize: typography.sizes.overline, fontWeight: '800', letterSpacing: 1.2 },
  title: { color: theme.navy, fontSize: typography.sizes.display, fontWeight: '800', marginTop: spacing.tiny },
  subtitle: { color: theme.muted, fontSize: typography.sizes.body, marginHorizontal: spacing.comfortable, marginTop: spacing.xsPlus, marginBottom: spacing.regular },
  filterButton: { minHeight: 44, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginHorizontal: spacing.lg, marginBottom: spacing.sm, paddingHorizontal: spacing.mdPlus, borderRadius: radii.mdTight, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.panel },
  filterButtonText: { color: theme.text, fontSize: typography.sizes.small, fontWeight: '800' },
  reportButton: { flexDirection: 'row', backgroundColor: theme.accent, borderRadius: radii.mdPlus, minHeight: 44, paddingHorizontal: spacing.regular, alignItems: 'center', justifyContent: 'center', gap: spacing.tight },
  reportText: { color: theme.onAccent, fontSize: typography.sizes.body, fontWeight: '800' },
  filters: { maxHeight: 48, flexGrow: 0 },
  chip: { borderWidth: 1, borderColor: theme.border, borderRadius: radii.xlSmall, paddingHorizontal: spacing.mdPlus, minHeight: 44, justifyContent: 'center', backgroundColor: theme.panel },
  chipActive: { backgroundColor: theme.navy, borderColor: theme.navy },
  chipText: { color: theme.muted, fontSize: typography.sizes.small, fontWeight: '700' },
  chipTextActive: { color: theme.onAccent },
  info: { color: theme.warning, fontSize: typography.sizes.small, paddingHorizontal: spacing.comfortable, paddingTop: spacing.md },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.xxl, gap: spacing.md },
  muted: { color: theme.muted, fontSize: typography.sizes.helper, lineHeight: typography.lineHeights.helper },
  error: { color: theme.danger, textAlign: 'center', fontSize: typography.sizes.body },
  retry: { backgroundColor: theme.accent, borderRadius: radii.mdTight, paddingHorizontal: spacing.comfortable, paddingVertical: spacing.md },
  retryText: { color: theme.onAccent, fontWeight: '800' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.sm, minHeight: 240 },
  emptyIcon: { color: theme.success, fontSize: typography.sizes.iconExtraLarge, fontWeight: '700' },
  emptyTitle: { color: theme.navy, fontSize: typography.sizes.heading, fontWeight: '800' },
  card: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start', backgroundColor: theme.panel, borderWidth: 1, borderColor: theme.border, borderRadius: radii.lgPlus, padding: spacing.regularPlus },
  incidentIcon: { width: 38, height: 38, marginTop: spacing.xsPlus, alignItems: 'center', justifyContent: 'center', borderRadius: radii.mdTight },
  cardTitle: { color: theme.navy, fontSize: typography.sizes.bodyStrong, fontWeight: '800' },
  description: { color: theme.text, fontSize: typography.sizes.helper, lineHeight: typography.lineHeights.bodySmall },
  confidence: { color: theme.muted, fontSize: typography.sizes.caption },
  chevron: { color: theme.muted, fontSize: typography.sizes.pageTitle },
  notice: { position: 'absolute', left: 16, right: 16, bottom: 76, backgroundColor: theme.navy, color: theme.onNavy, padding: spacing.md, borderRadius: radii.mdTight, overflow: 'hidden' },
  filterBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' },
  filterSheet: { maxHeight: '90%', padding: spacing.comfortable, gap: spacing.narrow, borderTopLeftRadius: 22, borderTopRightRadius: 22, backgroundColor: theme.panel },
  filterHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  filterTitle: { color: theme.navy, fontSize: typography.sizes.titleSmall, fontWeight: '800' },
  close: { color: theme.muted, fontSize: typography.sizes.titleSmall, padding: spacing.tight },
  filterLabel: { color: theme.muted, fontSize: typography.sizes.overline, fontWeight: '900', letterSpacing: 0.8, marginTop: spacing.xs },
  filterHint: { color: theme.muted, fontSize: typography.sizes.tiny },
  optionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.smTight },
  option: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.narrow, borderWidth: 1, borderColor: theme.border, borderRadius: radii.lg, backgroundColor: theme.bg },
  optionActive: { backgroundColor: theme.accent, borderColor: theme.accent },
  optionText: { color: theme.text, fontSize: typography.sizes.caption, fontWeight: '700' },
  optionTextActive: { color: theme.onAccent },
  filterActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.tight },
  resetButton: { minHeight: 46, justifyContent: 'center', paddingHorizontal: spacing.mdPlus, borderWidth: 1, borderColor: theme.border, borderRadius: radii.mdPlus },
  resetText: { color: theme.text, fontWeight: '700' },
  applyButton: { flex: 1, minHeight: 46, justifyContent: 'center', alignItems: 'center', paddingHorizontal: spacing.narrow, borderRadius: radii.mdPlus, backgroundColor: theme.accent },
  applyText: { color: theme.onAccent, fontWeight: '800', textAlign: 'center' },
  clearFilters: { color: theme.accent, fontSize: typography.sizes.small, fontWeight: '800', padding: spacing.sm },
});
