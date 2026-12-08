import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { radii, typography, spacing, useThemeStyles, useThemeTokens, type ThemeTokens } from '../src/core/theme';
import { RoadMap } from '../src/feature/map/RoadMap';
import { MapAttribution } from '../src/feature/map/MapAttribution';
import { formatDistance, formatDuration } from '../src/feature/navigation/format';
import { deadline, effectiveDurationSeconds } from '../src/feature/navigation/session/sessionLogic';
import { InterruptionCause } from '../src/feature/navigation/session/types';
import { Incident } from '../src/core/api';
import { IncidentModal } from '../src/feature/incidents/IncidentModal';
import { ReportModal } from '../src/feature/incidents/ReportModal';
import { useIncidents } from '../src/feature/incidents/useIncidents';
import { ConsentPrompt } from '../src/feature/traffic/ConsentPrompt';
import { getConsent, setStatisticsConsent } from '../src/feature/traffic/consentStore';
import { invalidateConsentCache } from '../src/feature/traffic/observationCollector';
import { RecommendationCard } from '../src/feature/recommendations/RecommendationCard';
import { useRecommendation } from '../src/feature/recommendations/useRecommendation';
import { useNavigationSession } from '../src/feature/navigation/session/useNavigationSession';
import { useTraffic } from '../src/feature/traffic/useTraffic';
import { SegmentDetailsSheet } from '../src/feature/map/SegmentDetailsSheet';
import { DEFAULT_CENTER } from '../src/core/config';

const CAUSES: Record<InterruptionCause, string> = {
  GPS_INDISPONIBLE: 'Signal GPS indisponible ou imprécis',
  RESEAU_INDISPONIBLE: 'Réseau indisponible',
  DONNEES_CARTOGRAPHIQUES_INDISPONIBLES: 'Données cartographiques indisponibles',
  APPLICATION_FERMEE: 'Application fermée ou mise en veille',
  SYSTEME_INDISPONIBLE: 'Système indisponible',
};
const time = (t: number) => new Date(t).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });

export default function NavigationScreen() {
  const theme = useThemeTokens();
  const s = useThemeStyles(createStyles);
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, guidance, user, finishNow, retry, applyRoute } = useNavigationSession(String(id));
  const reco = useRecommendation(session, user, guidance, applyRoute);
  const center = user ?? (session?.lastKnownPosition ? { lat: session.lastKnownPosition.lat, lon: session.lastKnownPosition.lon } : DEFAULT_CENTER);
  const { incidents, upsert, error: incidentError } = useIncidents(center);
  const traffic = useTraffic(center);
  const [reportOpen, setReportOpen] = useState(false);
  const [askConsent, setAskConsent] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => { getConsent().then((c) => { if (c === null) setAskConsent(true); }); }, []);
  const chooseConsent = async (granted: boolean) => {
    setAskConsent(false); await setStatisticsConsent(granted); invalidateConsentCache();
  };
  const [openIncidentId, setOpenIncidentId] = useState<string | null>(null);
  const [openSegmentId, setOpenSegmentId] = useState<string | null>(null);
  const selectedSegment = traffic.segments.find((segment) => segment.segmentId === openSegmentId) ?? null;
  const openIncident = incidents.find((i) => i.id === openIncidentId) ?? null;
  if (!session) return <View style={s.root} />;

  const route = {
    id: session.route.id, distanceMeters: session.route.distanceMeters, durationSeconds: session.route.durationSeconds,
    geometry: { type: 'LineString' as const, coordinates: session.route.coordinates },
    estimationSource: 'DUREE_REFERENCE' as const,
  };
  const interrupted = session.status === 'EN_COURS' && session.operationalState !== 'ACTIVE';
  const ended = session.status !== 'EN_COURS';
  const last = session.lastKnownPosition;
  const dl = deadline(session);
  const confirmEnd = () =>
    Alert.alert('Terminer la navigation ?', undefined, [{ text: 'Continuer', style: 'cancel' }, { text: 'Terminer', style: 'destructive', onPress: finishNow }]);

  return (
    <View style={s.root}>
      <RoadMap
        user={user ?? (last ? { lat: last.lat, lon: last.lon } : null)}
        destination={session.destination}
        routes={reco.rec ? [route, {
          id: reco.rec.proposedRoute.id, distanceMeters: reco.rec.proposedRoute.distanceMeters,
          durationSeconds: reco.rec.proposedRoute.durationSeconds, geometry: reco.rec.proposedRoute.geometry,
          estimationSource: 'DUREE_REFERENCE' as const,
        }] : [route]}
        selectedId={route.id}
        follow={!interrupted && !ended ? user : null}
        onPressMap={() => undefined}
        traffic={traffic.segments}
        onPressTraffic={setOpenSegmentId}
        incidents={incidents} onPressIncident={setOpenIncidentId}
      />
      {!interrupted && !ended && (
        <Pressable style={s.fab} onPress={() => setReportOpen(true)}><Text style={s.fabText}>⚠ Signaler</Text></Pressable>
      )}
      {/* Signalement uniquement avec une position GPS fiable (user n'est renseigné que pour un fix valide). */}
      <ReportModal visible={reportOpen} position={user} onClose={() => setReportOpen(false)} onDone={(i: Incident) => { upsert(i); }}
        onQueued={() => { setToast('Pas de réseau : signalement mis en file, envoi au retour de la connexion.'); setTimeout(() => setToast(null), 5000); }} />
      {toast && <View style={s.toast}><Text style={s.toastText}>{toast}</Text></View>}
      <ConsentPrompt visible={askConsent} onChoose={chooseConsent} />
      <IncidentModal incident={openIncident} onClose={() => setOpenIncidentId(null)} onUpdated={upsert} />
      <SegmentDetailsSheet segment={selectedSegment} onClose={() => setOpenSegmentId(null)} />

      {!interrupted && !ended && (
        <SafeAreaView edges={['top']} style={s.top} pointerEvents="none">
          <View style={s.instruction}>
            <Text style={s.instrMain} numberOfLines={2}>
              {guidance?.nextStep?.instruction ?? (guidance ? `Continuez vers ${session.destination.name}` : 'Recherche de votre position…')}
            </Text>
            {guidance?.distanceToNextStepMeters != null && <Text style={s.instrDist}>dans {formatDistance(guidance.distanceToNextStepMeters)}</Text>}
            {guidance && guidance.offRouteMeters > 60 && <Text style={s.warn}>Vous semblez hors de l’itinéraire</Text>}
            {incidentError && <Text style={s.warn}>Les incidents n’ont pas pu être actualisés.</Text>}
          </View>
        </SafeAreaView>
      )}

      <SafeAreaView edges={['bottom']} style={s.sheet}>
        {interrupted && (
          <>
            <Text style={s.title}>Navigation interrompue</Text>
            {session.episodes[session.episodes.length - 1]?.causes.map((c) => (
              <Text key={c.cause} style={s.line}>• {CAUSES[c.cause]}</Text>
            ))}
            {last && <Text style={s.stale}>Dernière position connue (obsolète) : {time(last.at)}</Text>}
            {dl && <Text style={s.line}>Restauration possible jusqu’au {time(dl)}</Text>}
            <Text style={s.muted}>Aucune instruction n’est donnée tant que la position n’est pas fiable.</Text>
            <Pressable style={s.btn} onPress={retry}><Text style={s.btnText}>Réessayer la reprise</Text></Pressable>
          </>
        )}
        {!interrupted && !ended && reco.rec && (
          <RecommendationCard rec={reco.rec} error={reco.error} onAccept={reco.accept} onIgnore={reco.ignore} />
        )}
        {!interrupted && !ended && (
          <View style={s.row}>
            <View>
              <Text style={s.big}>{guidance ? formatDuration(guidance.remainingSeconds) : '—'}</Text>
              <Text style={s.muted}>{guidance ? formatDistance(guidance.remainingMeters) : 'en attente du GPS'}</Text>
            </View>
            <Pressable style={s.end} onPress={confirmEnd}><Text style={s.endText}>Terminer</Text></Pressable>
          </View>
        )}
        {ended && (
          <>
            <Text style={s.title}>
              {session.status === 'TERMINEE' ? 'Navigation terminée' : session.status === 'EXPIREE' ? 'Session expirée' : 'Navigation annulée'}
            </Text>
            <Text style={s.line}>Durée effective : {effectiveDurationSeconds(session) != null ? formatDuration(effectiveDurationSeconds(session)!) : 'indisponible'}</Text>
            {session.distanceTraveledMeters > 0 && <Text style={s.line}>Distance : {formatDistance(session.distanceTraveledMeters)}</Text>}
            {session.status === 'EXPIREE' && <Text style={s.muted}>Elle n’est plus restaurable. Vous pouvez démarrer une nouvelle navigation.</Text>}
            <Pressable style={s.btn} onPress={() => router.replace('/')}><Text style={s.btnText}>Retour à la carte</Text></Pressable>
          </>
        )}
        <MapAttribution />
      </SafeAreaView>
    </View>
  );
}

const createStyles = (theme: ThemeTokens) => StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  top: { position: 'absolute', top: 0, left: 0, right: 0, padding: spacing.md },
  instruction: { backgroundColor: theme.accent, borderRadius: radii.lgPlus, padding: spacing.lg },
  instrMain: { color: theme.onAccent, fontSize: typography.sizes.titleSmall, fontWeight: '800' },
  instrDist: { color: theme.onAccent, fontSize: typography.sizes.bodyStrong, marginTop: spacing.xs, fontWeight: '600' },
  warn: { color: theme.danger, marginTop: spacing.tight, fontWeight: '700' },
  fab: { position: 'absolute', right: 14, top: 150, backgroundColor: theme.panel, borderColor: theme.danger, borderWidth: 1, borderRadius: radii.xl, paddingVertical: spacing.narrow, paddingHorizontal: spacing.lg },
  toast: { position: 'absolute', left: 16, right: 16, top: 210, backgroundColor: theme.accent, borderRadius: radii.mdTight, padding: spacing.md },
  toastText: { color: theme.onAccent, fontWeight: '700' },
  fabText: { color: theme.danger, fontWeight: '800' },
  sheet: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: theme.panel, borderTopLeftRadius: 20, borderTopRightRadius: 20, borderTopWidth: 1, borderColor: theme.border, padding: spacing.lg, gap: spacing.sm },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  big: { color: theme.text, fontSize: typography.sizes.display, fontWeight: '800' },
  title: { color: theme.text, fontSize: typography.sizes.titleSmall, fontWeight: '800' },
  line: { color: theme.text, fontSize: typography.sizes.body },
  stale: { color: theme.danger, fontSize: typography.sizes.helper, fontWeight: '600' },
  muted: { color: theme.muted, fontSize: typography.sizes.helper },
  btn: { backgroundColor: theme.accent, borderRadius: radii.md, padding: spacing.regular, alignItems: 'center', marginTop: spacing.tight },
  btnText: { color: theme.onAccent, fontWeight: '800' },
  end: { backgroundColor: theme.bg, borderColor: theme.danger, borderWidth: 1, borderRadius: radii.md, paddingVertical: spacing.md, paddingHorizontal: spacing.xl },
  endText: { color: theme.danger, fontWeight: '800' },
});
