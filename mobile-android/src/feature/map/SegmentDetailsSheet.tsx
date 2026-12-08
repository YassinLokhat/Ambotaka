import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { TrafficSegment } from '../../core/api';
import { radii, typography, spacing, useThemeStyles, useThemeTokens, type ThemeTokens } from '../../core/theme';

const STATE: Record<TrafficSegment['state'], string> = {
  FLUIDE: 'Circulation fluide',
  RALENTI: 'Circulation ralentie',
  CONGESTIONNE: 'Circulation congestionnée',
  INCONNU: 'État indisponible',
};

export function SegmentDetailsSheet({ segment, onClose }: { segment: TrafficSegment | null; onClose: () => void }) {
  const theme = useThemeTokens();
  const s = useThemeStyles(createStyles);
  const [level, setLevel] = useState<0 | 1 | 2>(0);
  if (!segment) return null;
  const ratio = segment.freeFlowKph && segment.freeFlowKph > 0
    ? Math.round((segment.meanSpeedKph / segment.freeFlowKph) * 100)
    : null;
  const updated = new Date(segment.computedAt).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={s.backdrop} onPress={onClose}>
        <Pressable style={[s.sheet, level === 2 && s.expanded]} onPress={() => undefined}>
          <Pressable style={s.handleArea} accessibilityRole="button" accessibilityLabel="Développer les détails du tronçon" onPress={() => setLevel((current) => current === 2 ? 0 : (current + 1) as 1 | 2)}>
            <View style={s.handle} />
          </Pressable>
          <View style={s.header}>
            <View style={{ flex: 1 }}>
              <Text style={s.kicker}>TRONÇON ROUTIER</Text>
              <Text style={s.title} numberOfLines={2}>{segment.name || 'Route sans nom'}</Text>
            </View>
            <Pressable style={s.close} onPress={onClose}><Text style={s.closeText}>✕</Text></Pressable>
          </View>
          <View style={s.statusRow}>
            <View style={[s.dot, { backgroundColor: segment.state === 'FLUIDE' ? theme.success : segment.state === 'RALENTI' ? theme.warning : segment.state === 'CONGESTIONNE' ? theme.danger : theme.muted }]} />
            <Text style={s.status}>{STATE[segment.state]}</Text>
          </View>
          {level > 0 && (
            <ScrollView>
              <View style={s.metrics}>
                <Metric label="Vitesse actuelle" value={`${Math.round(segment.meanSpeedKph)} km/h`} />
                <Metric label="Vitesse libre" value={segment.freeFlowKph ? `${Math.round(segment.freeFlowKph)} km/h` : 'Indisponible'} />
                <Metric label="Écart de vitesse" value={ratio == null ? 'Indisponible' : `${ratio} %`} />
              </View>
              {level === 2 && (
                <View style={s.details}>
                  {!segment.simulated && <Text style={s.detail}>Observations : {segment.sampleCount}</Text>}
                  <Text style={s.detail}>Fiabilité estimée : {Math.round(segment.confidence * 100)} %</Text>
                  <Text style={s.detail}>Dernière mise à jour : {updated}</Text>
                  <Text style={s.notice}>Les valeurs de vitesse sont des estimations et peuvent ne pas refléter les conditions sur la route.</Text>
                </View>
              )}
            </ScrollView>
          )}
          {level < 2 && <Pressable style={s.more} onPress={() => setLevel((current) => (current + 1) as 1 | 2)}><Text style={s.moreText}>{level === 0 ? 'Voir les informations' : 'Afficher les détails'}</Text></Pressable>}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  const theme = useThemeTokens();
  const s = useThemeStyles(createStyles);
  return <View style={s.metric}><Text style={s.metricValue}>{value}</Text><Text style={s.metricLabel}>{label}</Text></View>;
}

const createStyles = (theme: ThemeTokens) => StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(20,43,69,0.28)' },
  sheet: { maxHeight: '48%', backgroundColor: theme.panel, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: spacing.xl, paddingBottom: spacing.xxlPlus, borderWidth: 1, borderColor: theme.border },
  expanded: { maxHeight: '82%' },
  handleArea: { height: 28, alignItems: 'center', justifyContent: 'center' },
  handle: { width: 42, height: 5, borderRadius: radii.tiny, backgroundColor: theme.track },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  kicker: { color: theme.muted, fontSize: typography.sizes.overline, fontWeight: '900', letterSpacing: 1 },
  title: { color: theme.navy, fontSize: typography.sizes.titleSmall, fontWeight: '800', marginTop: spacing.xs },
  close: { width: 42, height: 42, borderRadius: radii.md, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.bg },
  closeText: { color: theme.muted, fontSize: typography.sizes.heading, fontWeight: '700' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.mdPlus },
  dot: { width: 10, height: 10, borderRadius: radii.sm },
  status: { color: theme.text, fontSize: typography.sizes.body, fontWeight: '700' },
  metrics: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg },
  metric: { flex: 1, minHeight: 76, justifyContent: 'center', padding: spacing.narrow, borderRadius: radii.mdPlus, backgroundColor: theme.bg },
  metricValue: { color: theme.navy, fontSize: typography.sizes.subtitleStrong, fontWeight: '900' },
  metricLabel: { color: theme.muted, fontSize: typography.sizes.overline, marginTop: spacing.tiny },
  details: { gap: spacing.smTight, marginTop: spacing.lg, paddingBottom: spacing.narrow },
  detail: { color: theme.text, fontSize: typography.sizes.helper },
  notice: { color: theme.muted, fontSize: typography.sizes.caption, lineHeight: typography.lineHeights.caption, marginTop: spacing.sm },
  more: { minHeight: 46, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.accent, borderRadius: radii.mdPlus, marginTop: spacing.lg },
  moreText: { color: theme.onAccent, fontSize: typography.sizes.body, fontWeight: '800' },
});
