import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import * as SecureStore from 'expo-secure-store';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Place } from '../src/core/api';
import { DEFAULT_CENTER, MAX_GPS_ACCURACY_M } from '../src/core/config';
import { radii, typography, spacing, useThemeStyles, useThemeTokens, type ThemeTokens } from '../src/core/theme';
import { useCurrentPosition } from '../src/core/useCurrentPosition';
import { RoadMap } from '../src/feature/map/RoadMap';
import { MapAttribution } from '../src/feature/map/MapAttribution';
import { formatDistance, formatDuration, routeProvenance } from '../src/feature/navigation/format';
import { useRoutes } from '../src/feature/navigation/useRoutes';
import { acknowledgeExpired, startNavigation, startupHousekeeping } from '../src/feature/navigation/session/sessionService';
import { SessionRecord } from '../src/feature/navigation/session/types';
import { Incident } from '../src/core/api';
import { IncidentModal } from '../src/feature/incidents/IncidentModal';
import { ReportModal } from '../src/feature/incidents/ReportModal';
import { useTraffic } from '../src/feature/traffic/useTraffic';
import { useIncidents } from '../src/feature/incidents/useIncidents';
import { usePlaceSearch } from '../src/feature/search/usePlaceSearch';
import { MainTabBar } from '../src/feature/navigation/MainTabBar';
import { SegmentDetailsSheet } from '../src/feature/map/SegmentDetailsSheet';

export default function Home() {
  const theme = useThemeTokens();
  const s = useThemeStyles(createStyles);
  const [initialised, setInitialised] = useState(false);
  const { position, refresh } = useCurrentPosition(initialised);
  useEffect(() => {
    let active = true;
    void SecureStore.getItemAsync('ambotaka.onboarding.completed').then((done) => {
      if (!active) return;
      if (done !== 'true') router.replace('/onboarding');
      else setInitialised(true);
    }).catch(() => {
      if (active) router.replace('/onboarding');
    });
    return () => { active = false; };
  }, []);
  const user = position.status === 'ready' ? position : null;
  const reliable = !!user && (user.accuracy ?? Infinity) <= MAX_GPS_ACCURACY_M;

  const [query, setQuery] = useState('');
  const [searchField, setSearchField] = useState<'origin' | 'destination'>('destination');
  const [origin, setOrigin] = useState<Place | null>(null);
  const [destination, setDestination] = useState<(Place | { id: string; name: string; address: string; lat: number; lon: number }) | null>(null);
  const places = usePlaceSearch(query, user ?? undefined);
  const routeOrigin = origin ?? (reliable ? user : null);
  const routes = useRoutes();
  const { incidents, upsert, error: incidentError, refresh: refreshIncidents } = useIncidents(user ?? DEFAULT_CENTER);
  const traffic = useTraffic(user ?? null);
  const trafficHint = traffic.status === 'OK'
    ? `Trafic actualisé · ${traffic.segments.length} tronçon${traffic.segments.length > 1 ? 's' : ''}`
    : traffic.status === 'DONNEES_INSUFFISANTES' ? 'Trafic : données insuffisantes dans cette zone'
    : traffic.status === 'ERREUR' ? 'Trafic indisponible' : 'Trafic : chargement…';
  const trafficSummary = useMemo(() => {
    const total = traffic.segments.length;
    const count = (state: 'FLUIDE' | 'RALENTI' | 'CONGESTIONNE') =>
      traffic.segments.filter((segment) => segment.state === state).length;
    const percent = (value: number) => total ? `${Math.round(value / total * 100)}%` : '—';
    return {
      fluid: percent(count('FLUIDE')),
      slow: percent(count('RALENTI')),
      dense: percent(count('CONGESTIONNE')),
    };
  }, [traffic.segments]);
  const [reportOpen, setReportOpen] = useState(false);
  const [openIncidentId, setOpenIncidentId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const openIncident = incidents.find((i) => i.id === openIncidentId) ?? null;
  const onReported = (i: Incident, merged: boolean) => {
    upsert(i);
    setToast(merged ? 'Merci ! Votre signalement a été ajouté à un incident proche.' : 'Merci ! Incident signalé.');
    setTimeout(() => setToast(null), 4000);
  };
  const [resumable, setResumable] = useState<SessionRecord | null>(null);
  const [expiredNotices, setExpiredNotices] = useState(0);
  const [selectedSegmentId, setSelectedSegmentId] = useState<string | null>(null);
  const selectedSegment = traffic.segments.find((segment) => segment.segmentId === selectedSegmentId) ?? null;

  // À l'ouverture / retour sur l'écran : expiration éventuelle, session reprenable, notice groupée (RES-013).
  useFocusEffect(useCallback(() => {
    startupHousekeeping().then((r) => { setResumable(r.active); setExpiredNotices(r.expiredNotices); });
  }, []));

  const selectedRoute = routes.routes.find((r) => r.id === routes.selectedId);
  const start = async () => {
    if (!selectedRoute || !destination) return;
    const session = await startNavigation(selectedRoute, { name: destination.name, lat: destination.lat, lon: destination.lon });
    router.push({ pathname: '/navigation', params: { id: session.id } });
  };
  const retryRouteSearch = () => {
    if (destination && routeOrigin) {
      void routes.search(routeOrigin, destination, origin ? undefined : user?.accuracy);
    }
  };

  // Une origine choisie manuellement remplace le GPS ; sinon, un fix fiable est requis.
  useEffect(() => {
    if (destination && routeOrigin) routes.search(routeOrigin, destination, origin ? undefined : user?.accuracy);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [destination, routeOrigin?.lat, routeOrigin?.lon, reliable]);

  const choose = (p: Place) => {
    if (searchField === 'origin') {
      setOrigin(p);
      setSearchField('destination');
    } else {
      setDestination(p);
    }
    setQuery('');
    places.clear();
  };
  const pickOnMap = (c: { lat: number; lon: number }) => {
    const point = { id: 'map', name: 'Point sur la carte', address: `${c.lat.toFixed(5)}, ${c.lon.toFixed(5)}`, ...c };
    if (searchField === 'origin') {
      setOrigin(point);
      setSearchField('destination');
    } else {
      setDestination(point);
    }
    setQuery('');
    places.clear();
  };
  const clear = () => {
    setQuery('');
    if (searchField === 'origin') setOrigin(null);
    else setDestination(null);
    routes.reset();
  };
  const activateSearchField = (field: 'origin' | 'destination') => {
    setSearchField(field);
    setQuery('');
    places.clear();
  };

  if (!initialised) {
    return <View style={s.splash}><View style={s.logo}><Text style={s.logoText}>A</Text></View><Text style={s.splashBrand}>AMBOTAKA</Text><ActivityIndicator color={theme.accent} /></View>;
  }

  return (
    <View style={s.root}>
      <RoadMap user={user} destination={destination} routes={routes.routes} selectedId={routes.selectedId} onPressMap={pickOnMap} incidents={incidents} traffic={traffic.segments} onPressIncident={setOpenIncidentId} onPressTraffic={setSelectedSegmentId} />

      <SafeAreaView edges={['top']} style={s.top} pointerEvents="box-none">
        <View style={s.header}>
          <View style={s.brandRow}><View style={s.brandIcon}><Text style={s.brandIconText}>A</Text></View><View><Text style={s.brand}>Ambotaka</Text><Text style={s.brandSubtitle}>Antananarivo</Text></View></View>
          <View style={s.headerActions}>
          <Pressable accessibilityRole="button" accessibilityLabel="Notifications" style={s.headerButton} onPress={() => router.push('/notifications')}><Ionicons name="notifications-outline" size={20} color={theme.navy} /></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Profil" style={s.headerButton} onPress={() => router.push('/profile')}><Ionicons name="person-outline" size={20} color={theme.navy} /></Pressable>
          </View>
        </View>
        <View style={s.routeFields}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Départ : ${origin?.name ?? (user ? 'ma position' : 'position GPS indisponible')}. Modifier le départ`}
            style={[s.routeField, searchField === 'origin' && s.routeFieldActive]}
            onPress={() => activateSearchField('origin')}
          >
            <Text style={s.routeFieldLabel}>Départ</Text>
            <Text style={s.routeFieldValue} numberOfLines={1}>{origin?.name ?? (user ? 'Ma position' : 'Position GPS')}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Arrivée : ${destination?.name ?? 'à choisir'}. Modifier l’arrivée`}
            style={[s.routeField, searchField === 'destination' && s.routeFieldActive]}
            onPress={() => activateSearchField('destination')}
          >
            <Text style={s.routeFieldLabel}>Arrivée</Text>
            <Text style={s.routeFieldValue} numberOfLines={1}>{destination?.name ?? 'Choisir une destination'}</Text>
          </Pressable>
        </View>
        <View style={s.searchBox}>
          <Ionicons name="search" size={20} color={theme.accent} style={s.searchIcon} />
          <TextInput
            value={query}
            onChangeText={(t) => {
              setQuery(t);
              if (searchField === 'origin') setOrigin(null);
              else setDestination(null);
              routes.reset();
            }}
            placeholder={searchField === 'origin' ? 'Rechercher un départ' : 'Où allez-vous ?'}
            placeholderTextColor={theme.muted}
            style={s.input}
          />
          {query ? <Pressable onPress={clear}><Text style={s.clear}>✕</Text></Pressable> : null}
          {!query && <Text style={s.searchAction}>{searchField === 'origin' ? 'Départ' : 'Arrivée'}</Text>}
        </View>
          {!query && <Text style={s.mapPickHint}>Ou touchez la carte pour choisir ce point</Text>}
        {places.loading ? <ActivityIndicator color={theme.accent} style={{ marginTop: 8 }} /> : null}
        {places.error ? (
          <View style={s.searchStatus}>
            <Text style={s.error}>{places.error}</Text>
            <Pressable onPress={places.retry}><Text style={s.bannerAction}>Réessayer</Text></Pressable>
          </View>
        ) : null}
        {query.trim().length >= 2 && !places.loading && !places.error && places.results.length === 0 && (
          <View style={s.searchStatus}>
            <Text style={s.searchStatusText}>Aucun lieu trouvé. Vérifiez le nom ou choisissez un point sur la carte.</Text>
            <Pressable onPress={clear}><Text style={s.bannerAction}>Effacer la recherche</Text></Pressable>
          </View>
        )}
        {places.results.length > 0 && (
          <FlatList
            style={s.results}
            data={places.results}
            keyExtractor={(p) => p.id}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => (
              <Pressable style={s.result} onPress={() => choose(item)}>
                <Text style={s.resultName} numberOfLines={1}>{item.name}</Text>
                <Text style={s.resultAddr} numberOfLines={1}>{item.address}</Text>
              </Pressable>
            )}
          />
        )}
      </SafeAreaView>

      <Pressable accessibilityRole="button" accessibilityLabel="Créer un signalement" style={s.fab} onPress={() => setReportOpen(true)}>
        <Ionicons name="warning-outline" size={18} color={theme.onAccent} />
        <Text style={s.fabText}>Signaler</Text>
      </Pressable>
      {toast && <View style={s.toast}><Text style={s.toastText}>{toast}</Text></View>}
      <ReportModal visible={reportOpen} position={reliable && user ? { lat: user.lat, lon: user.lon } : null} onClose={() => setReportOpen(false)} onDone={onReported}
        onQueued={() => { setToast('Pas de réseau : votre signalement sera envoyé au retour de la connexion (10 min maximum).'); setTimeout(() => setToast(null), 5000); }} />
      <IncidentModal incident={openIncident} onClose={() => setOpenIncidentId(null)} onUpdated={upsert} />

      <SafeAreaView edges={['bottom']} style={s.sheet}>
        <ScrollView
          style={s.sheetScroll}
          contentContainerStyle={s.sheetContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={s.trafficOverview}>
            <View style={s.trafficHeading}>
              <Text style={s.trafficTitle}>État du trafic</Text>
              <Text style={s.trafficSource}>{traffic.status === 'OK' ? traffic.dataMode === 'SIMULE' ? 'Démonstration' : 'Actualisé' : traffic.status === 'ERREUR' ? 'Indisponible' : traffic.status === 'LOADING' ? 'Chargement…' : 'Données insuffisantes'}</Text>
            </View>
            <View style={s.trafficMetrics}>
              <View style={s.trafficMetric}><Text style={[s.trafficValue, { color: theme.success }]}>{trafficSummary.fluid}</Text><Text style={s.trafficLabel}>Fluide</Text></View>
              <View style={s.trafficMetric}><Text style={[s.trafficValue, { color: theme.warning }]}>{trafficSummary.slow}</Text><Text style={s.trafficLabel}>Ralenti</Text></View>
              <View style={s.trafficMetric}><Text style={[s.trafficValue, { color: theme.danger }]}>{trafficSummary.dense}</Text><Text style={s.trafficLabel}>Dense</Text></View>
            </View>
            <Text style={s.trafficHint}>{trafficHint}</Text>
          </View>
          {position.status === 'denied' && (
          !origin && <Banner text="Localisation refusée : choisissez un départ ou réessayez pour utiliser votre position." action="Réessayer" onPress={refresh} />
        )}
        {position.status === 'error' && !origin && <Banner text="Position introuvable : choisissez un départ sur la carte ou par recherche." action="Réessayer" onPress={refresh} />}
        {user && !reliable && !origin && (
          <Banner text={`Position imprécise (±${Math.round(user.accuracy ?? 0)} m). Attendez un meilleur signal GPS.`} action="Actualiser" onPress={refresh} />
        )}
        {expiredNotices > 0 && (
          <Banner
            text={`${expiredNotices} navigation${expiredNotices > 1 ? 's ont' : ' a'} expiré (plus de 24 h d’interruption). Un résumé est dans l’historique.`}
            action="OK" onPress={async () => { await acknowledgeExpired(); setExpiredNotices(0); }}
          />
        )}
        {resumable && (
          <Banner
            text={`Navigation vers « ${resumable.destination.name} » ${resumable.operationalState === 'ACTIVE' ? 'en cours' : 'interrompue'}.`}
            action="Reprendre" onPress={() => router.push({ pathname: '/navigation', params: { id: resumable.id } })}
          />
        )}
        {incidentError && (
          <Banner
            text="Les incidents n’ont pas pu être actualisés. Vérifiez votre connexion."
            action="Réessayer"
            onPress={() => { void refreshIncidents(); }}
          />
        )}
        {routes.loading && <ActivityIndicator color={theme.accent} />}
        {routes.error && (
          <View style={s.routeStatus}>
            <Text style={s.error}>{routes.error}</Text>
            <Pressable onPress={retryRouteSearch}><Text style={s.bannerAction}>Réessayer</Text></Pressable>
          </View>
        )}

        {routes.routes.map((r) => {
          const active = r.id === routes.selectedId;
          return (
            <Pressable key={r.id} onPress={() => routes.setSelectedId(r.id)} style={[s.card, active && s.cardActive]}>
              <View style={{ flex: 1 }}>
                <Text style={s.duration}>{formatDuration(r.estimatedDurationSeconds ?? r.durationSeconds)}</Text>
                <Text style={s.meta}>{formatDistance(r.distanceMeters)} · {r.recommended !== false ? 'Recommandé' : 'Alternative'}</Text>
                <Text style={s.prov}>{routeProvenance(r)}</Text>
                {typeof r.congestionSegments === 'number' && (
                  <Text style={s.prov}>
                    {r.congestionSegments === 0 ? 'Congestion faible détectée' : `${r.congestionSegments} segment${r.congestionSegments > 1 ? 's' : ''} congestionné${r.congestionSegments > 1 ? 's' : ''}`}
                    {typeof r.score === 'number' ? ` · score ${Math.round(r.score)}/100` : ''}
                  </Text>
                )}
              </View>
            </Pressable>
          );
        })}
        {routes.routes.length > 0 && (
          <Pressable style={s.startOn} onPress={start}>
            <Text style={s.startOnText}>Démarrer la navigation</Text>
          </Pressable>
        )}
        {!destination && routes.routes.length === 0 && (
          <View style={s.emptyPlan}><Text style={s.emptyPlanTitle}>Où souhaitez-vous aller ?</Text><Text style={s.hint}>Recherchez une destination ou touchez la carte.</Text></View>
        )}
        {destination && routes.hasSearched && !routes.loading && !routes.error && routes.routes.length === 0 && (
          <View style={s.routeStatus}>
            <Text style={s.emptyPlanTitle}>Aucun itinéraire trouvé</Text>
            <Text style={s.hint}>Modifiez le départ ou réessayez le calcul.</Text>
            {routeOrigin && <Pressable onPress={retryRouteSearch}><Text style={s.bannerAction}>Réessayer</Text></Pressable>}
          </View>
        )}
        <View style={s.legend}>
          <Text style={s.legendTitle}>État de circulation</Text>
          <View style={s.legendItems}>
            <Legend color={theme.success} label="Fluide" />
            <Legend color={theme.trafficSlow} label="Ralenti" />
            <Legend color={theme.trafficDense} label="Très ralenti" />
            <Legend color={theme.trafficBlocked} label="Bloqué" />
            <Legend color={theme.trafficUnknown} label="Inconnu" />
          </View>
        </View>
        <Text style={s.hint}>{trafficHint}</Text>
        <Pressable onPress={() => router.push('/feedback')}>
          <Text style={s.feedbackLink}>Un problème avec l’application ?</Text>
        </Pressable>
        <MapAttribution />
        </ScrollView>
      </SafeAreaView>
      <MainTabBar active="map" />
      <SegmentDetailsSheet segment={selectedSegment} onClose={() => setSelectedSegmentId(null)} />
    </View>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  const theme = useThemeTokens();
  const s = useThemeStyles(createStyles);
  return <View style={s.legendItem}><View style={[s.legendDot, { backgroundColor: color }]} /><Text style={s.legendLabel}>{label}</Text></View>;
}

function Banner({ text, action, onPress }: { text: string; action: string; onPress: () => void }) {
  const theme = useThemeTokens();
  const s = useThemeStyles(createStyles);
  return (
    <View style={s.banner}>
      <Text style={s.bannerText}>{text}</Text>
      <Pressable onPress={onPress}><Text style={s.bannerAction}>{action}</Text></Pressable>
    </View>
  );
}

const createStyles = (theme: ThemeTokens) => StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  splash: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg, backgroundColor: theme.bg },
  logo: { width: 70, height: 70, borderRadius: radii.xl, backgroundColor: theme.accent, alignItems: 'center', justifyContent: 'center' },
  logoText: { color: theme.onAccent, fontSize: typography.sizes.iconLarge, fontWeight: '900' },
  splashBrand: { color: theme.navy, fontSize: typography.sizes.subtitleStrong, fontWeight: '900', letterSpacing: 2 },
  top: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: spacing.regular },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.xsPlus, marginBottom: spacing.narrow },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.smPlus },
  brandIcon: { width: 38, height: 38, borderRadius: radii.mdPlus, backgroundColor: theme.accent, alignItems: 'center', justifyContent: 'center' },
  brandIconText: { color: theme.onAccent, fontSize: typography.sizes.titleMedium, fontWeight: '900' },
  brand: { color: theme.navy, fontSize: typography.sizes.bodyStrong, fontWeight: '900' },
  brandSubtitle: { color: theme.muted, fontSize: typography.sizes.overline, marginTop: spacing.hairline },
  headerActions: { flexDirection: 'row', gap: spacing.sm },
  headerButton: { width: 42, height: 42, borderRadius: radii.md, backgroundColor: theme.panel, borderWidth: 1, borderColor: theme.border, alignItems: 'center', justifyContent: 'center', elevation: 2 },
  headerButtonText: { color: theme.navy, fontSize: typography.sizes.headingStrong, fontWeight: '800' },
  routeFields: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm },
  routeField: { flex: 1, minWidth: 0, paddingVertical: spacing.sm, paddingHorizontal: spacing.narrow, borderRadius: radii.mdTight, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.panel, elevation: 2 },
  routeFieldActive: { borderColor: theme.accent, borderWidth: 2 },
  routeFieldLabel: { color: theme.muted, fontSize: typography.sizes.overline, fontWeight: '700' },
  routeFieldValue: { color: theme.navy, fontSize: typography.sizes.small, fontWeight: '800', marginTop: spacing.micro },
  searchBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.panel, borderRadius: radii.lgPlus, borderWidth: 1, borderColor: theme.border, paddingHorizontal: spacing.md, marginTop: spacing.micro, elevation: 3 },
  searchIcon: { marginRight: spacing.tight },
  input: { flex: 1, color: theme.text, fontSize: typography.sizes.bodyStrong, paddingVertical: spacing.mdPlus },
  searchAction: { color: theme.muted, fontSize: typography.sizes.small, fontWeight: '700' },
  mapPickHint: { color: theme.muted, fontSize: typography.sizes.overline, alignSelf: 'flex-end', marginTop: spacing.xs, marginRight: spacing.xs },
  clear: { color: theme.muted, fontSize: typography.sizes.heading, paddingLeft: spacing.narrow },
  results: { backgroundColor: theme.panel, borderRadius: radii.md, borderWidth: 1, borderColor: theme.border, marginTop: spacing.tight, maxHeight: 240, elevation: 4 },
  searchStatus: { backgroundColor: theme.panel, borderRadius: radii.md, borderWidth: 1, borderColor: theme.border, marginTop: spacing.tight, padding: spacing.md, gap: spacing.tight },
  searchStatusText: { color: theme.muted, fontSize: typography.sizes.small, lineHeight: typography.lineHeights.small },
  result: { padding: spacing.regular, borderBottomWidth: 1, borderBottomColor: theme.border },
  resultName: { color: theme.text, fontSize: typography.sizes.bodyStrong, fontWeight: '700' },
  resultAddr: { color: theme.muted, fontSize: typography.sizes.small, marginTop: spacing.micro },
  sheet: { position: 'absolute', bottom: 68, left: 0, right: 0, maxHeight: '48%', backgroundColor: theme.panel, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderTopWidth: 1, borderColor: theme.border, paddingHorizontal: spacing.regular, paddingTop: spacing.md },
  sheetScroll: { flexGrow: 0 },
  sheetContent: { gap: spacing.narrow, paddingBottom: spacing.sm },
  trafficOverview: { padding: spacing.md, borderRadius: radii.lg, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.panel, gap: spacing.sm },
  trafficHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  trafficTitle: { color: theme.navy, fontSize: typography.sizes.subtitleStrong, fontWeight: '800' },
  trafficSource: { color: theme.accent, fontSize: typography.sizes.overline, fontWeight: '700' },
  trafficMetrics: { flexDirection: 'row', gap: spacing.sm },
  trafficMetric: { flex: 1, padding: spacing.sm, borderRadius: radii.md, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.bg },
  trafficValue: { fontSize: typography.sizes.subtitleStrong, fontWeight: '800' },
  trafficLabel: { color: theme.muted, fontSize: typography.sizes.overline, marginTop: spacing.micro },
  trafficHint: { color: theme.muted, fontSize: typography.sizes.overline },
  emptyPlan: { alignItems: 'center', paddingVertical: spacing.xs },
  routeStatus: { alignItems: 'center', gap: spacing.tight, paddingVertical: spacing.tight },
  emptyPlanTitle: { color: theme.navy, fontSize: typography.sizes.subtitleStrong, fontWeight: '800' },
  legend: { padding: spacing.smWide, backgroundColor: theme.bg, borderRadius: radii.mdPlus, gap: spacing.sm },
  legendTitle: { color: theme.navy, fontWeight: '800', fontSize: typography.sizes.small },
  legendItems: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.narrow },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xsPlus },
  legendDot: { width: 9, height: 9, borderRadius: radii.dot },
  legendLabel: { color: theme.muted, fontSize: typography.sizes.overline, fontWeight: '600' },
  card: { flexDirection: 'row', backgroundColor: theme.bg, borderRadius: radii.md, borderWidth: 1, borderColor: theme.border, padding: spacing.regular },
  cardActive: { borderColor: theme.accent },
  duration: { color: theme.text, fontSize: typography.sizes.titleLarge, fontWeight: '800' },
  meta: { color: theme.text, fontSize: typography.sizes.body, marginTop: spacing.micro },
  prov: { color: theme.muted, fontSize: typography.sizes.small, marginTop: spacing.xs },
  start: { backgroundColor: theme.border, borderRadius: radii.md, padding: spacing.regular, alignItems: 'center' },
  startText: { color: theme.muted, fontWeight: '700' },
  startOn: { backgroundColor: theme.accent, borderRadius: radii.md, minHeight: 50, padding: spacing.regular, alignItems: 'center', justifyContent: 'center' },
  startOnText: { color: theme.onAccent, fontWeight: '800', fontSize: typography.sizes.bodyStrong },
  feedbackLink: { color: theme.muted, textAlign: 'center', fontSize: typography.sizes.small, textDecorationLine: 'underline', paddingBottom: spacing.xs },
  fab: { position: 'absolute', right: 14, top: 205, backgroundColor: theme.panel, borderColor: theme.danger, borderWidth: 1, borderRadius: radii.xl, paddingVertical: spacing.narrow, paddingHorizontal: spacing.lg, elevation: 3 },
  fabText: { color: theme.danger, fontWeight: '800' },
  toast: { position: 'absolute', left: 16, right: 16, top: 225, backgroundColor: theme.navy, borderRadius: radii.mdTight, padding: spacing.md, zIndex: 30 },
  toastText: { color: theme.onNavy, fontWeight: '700' },
  hint: { color: theme.muted, textAlign: 'center', paddingVertical: spacing.sm },
  error: { color: theme.danger, marginTop: spacing.tight, fontSize: typography.sizes.helper },
  banner: { backgroundColor: theme.warningSurface, borderColor: theme.warning, borderWidth: 1, borderRadius: radii.mdTight, padding: spacing.md, gap: spacing.tight },
  bannerText: { color: theme.text, fontSize: typography.sizes.helper },
  bannerAction: { color: theme.accent, fontWeight: '800' },
});
