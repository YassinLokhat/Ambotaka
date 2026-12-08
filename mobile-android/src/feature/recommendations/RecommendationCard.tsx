import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Recommendation } from '../../core/api';
import { radii, typography, spacing, useThemeStyles, useThemeTokens, type ThemeTokens } from '../../core/theme';

export function RecommendationCard({ rec, error, onAccept, onIgnore }: {
  rec: Recommendation; error: string | null; onAccept: () => void; onIgnore: () => void;
}) {
  const theme = useThemeTokens();
  const s = useThemeStyles(createStyles);
  const [left, setLeft] = useState(() => Math.max(0, Math.round((new Date(rec.expiresAt).getTime() - Date.now()) / 1000)));
  useEffect(() => {
    const t = setInterval(() => setLeft(Math.max(0, Math.round((new Date(rec.expiresAt).getTime() - Date.now()) / 1000))), 1000);
    return () => clearInterval(t);
  }, [rec.expiresAt]);
  const mins = Math.max(1, Math.round(rec.gainSeconds / 60));
  const simulated = rec.trafficDataMode === 'SIMULE' || rec.reasons.some((r) => r.simulated === true);
  const sourceLabel = rec.estimationSource === 'PROFIL_HISTORIQUE'
    ? 'le profil historique de ce créneau'
    : rec.estimationSource === 'TRAFIC_RECENT'
      ? 'le trafic communautaire récent'
      : 'la durée de référence du fournisseur';

  return (
    <View style={s.card}>
      <Text style={s.title}>Itinéraire plus rapide · −{mins} min</Text>
      <Text style={s.text}>{rec.motif}</Text>
      <Text style={s.meta}>
        Confiance {Math.round(rec.confidence * 100)} % · durée du fournisseur ajustée par {simulated ? 'le trafic simulé de démonstration' : sourceLabel} · offre valable {left} s
      </Text>
      {typeof rec.score === 'number' && typeof rec.proposedScore === 'number' && (
        <Text style={s.meta}>Scores multicritères : {Math.round(rec.score)}/100 courant · {Math.round(rec.proposedScore)}/100 proposé</Text>
      )}
      {simulated && <Text style={s.demo}>Démonstration : retards simulés, jamais présentés comme une mesure réelle.</Text>}
      {error && <Text style={s.error}>{error}</Text>}
      <View style={s.row}>
        <Pressable style={[s.btn, s.yes]} disabled={left === 0} onPress={onAccept}><Text style={s.yesText}>Changer d’itinéraire</Text></Pressable>
        <Pressable style={[s.btn, s.no]} onPress={onIgnore}><Text style={s.noText}>Ignorer</Text></Pressable>
      </View>
    </View>
  );
}

const createStyles = (theme: ThemeTokens) => StyleSheet.create({
  card: { backgroundColor: theme.bg, borderColor: theme.accent, borderWidth: 1, borderRadius: radii.md, padding: spacing.md, gap: spacing.tight },
  title: { color: theme.accent, fontWeight: '800', fontSize: typography.sizes.subtitle },
  text: { color: theme.text, fontSize: typography.sizes.body },
  meta: { color: theme.muted, fontSize: typography.sizes.small },
  demo: { color: theme.accent, fontSize: typography.sizes.small, fontWeight: '700' },
  error: { color: theme.danger, fontSize: typography.sizes.helper },
  row: { flexDirection: 'row', gap: spacing.narrow, marginTop: spacing.xs },
  btn: { flex: 1, borderRadius: radii.mdTight, padding: spacing.md, alignItems: 'center' },
  yes: { backgroundColor: theme.accent },
  yesText: { color: theme.onAccent, fontWeight: '800' },
  no: { borderWidth: 1, borderColor: theme.border },
  noText: { color: theme.text, fontWeight: '700' },
});
