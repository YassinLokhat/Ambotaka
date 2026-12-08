import { router } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '../src/core/api';
import {
  canSendFeedback, FEEDBACK_CATEGORIES, feedbackErrorMessage, FeedbackCategory, MAX_FEEDBACK_DESCRIPTION,
} from '../src/core/feedback';
import { radii, typography, spacing, useThemeStyles, useThemeTokens, type ThemeTokens } from '../src/core/theme';

export default function Feedback() {
  const theme = useThemeTokens();
  const s = useThemeStyles(createStyles);
  const [category, setCategory] = useState<FeedbackCategory | null>(null);
  const [description, setDescription] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const submit = async () => {
    if (!canSendFeedback(description) || sending) return;
    setSending(true);
    setError(null);
    try {
      await api.submitFeedback({ category: category ?? undefined, description: description.trim() });
      setSent(true);
      setDescription('');
      setCategory(null);
    } catch (e) {
      setError(feedbackErrorMessage(e));
    } finally {
      setSending(false);
    }
  };

  return (
    <SafeAreaView style={s.root}>
      <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => router.back()}><Text style={s.back}>← Retour</Text></Pressable>
        <Text style={s.h1}>Signaler un problème</Text>
        <Text style={s.intro}>
          Décrivez le problème rencontré dans l’application. Votre retour n’est envoyé que si vous appuyez sur « Envoyer mon retour ».
        </Text>

        <View style={s.notice}>
          <Text style={s.noticeText}>Aucun journal technique, aucune position GPS ni donnée personnelle n’est joint automatiquement.</Text>
          <Text style={s.noticeText}>
            Pour un danger sur la route, utilisez le bouton « Signaler » de la carte : ce formulaire ne concerne pas les incidents routiers.
          </Text>
        </View>

        {sent ? (
          <View style={s.success}>
            <Text style={s.successTitle}>Merci, votre retour a bien été envoyé.</Text>
            <Text style={s.muted}>L’équipe de développement pourra le consulter et le traiter.</Text>
            <Pressable style={s.secondary} onPress={() => { setSent(false); setDescription(''); setCategory(null); }}>
              <Text style={s.secondaryText}>Envoyer un autre retour</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <Text style={s.label}>Catégorie <Text style={s.optional}>(facultatif)</Text></Text>
            <View style={s.chips}>
              {FEEDBACK_CATEGORIES.map((c) => {
                const active = category === c.value;
                return (
                  <Pressable key={c.value} onPress={() => setCategory(active ? null : c.value)} style={[s.chip, active && s.chipActive]}>
                    <Text style={[s.chipText, active && s.chipTextActive]}>{c.label}</Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={s.label}>Description</Text>
            <TextInput
              value={description}
              onChangeText={(t) => { setDescription(t); if (error) setError(null); }}
              placeholder="Ex. : le guidage a annoncé un virage après l’intersection."
              placeholderTextColor={theme.muted}
              style={s.input}
              multiline
              textAlignVertical="top"
              maxLength={MAX_FEEDBACK_DESCRIPTION}
            />
            <Text style={s.counter}>{description.length} / {MAX_FEEDBACK_DESCRIPTION}</Text>
            {error && <Text style={s.error}>{error}</Text>}

            <Pressable
              style={[s.send, (!canSendFeedback(description) || sending) && s.sendDisabled]}
              disabled={!canSendFeedback(description) || sending}
              onPress={submit}
            >
              {sending ? <ActivityIndicator color={theme.onAccent} /> : <Text style={s.sendText}>Envoyer mon retour</Text>}
            </Pressable>
            <Text style={s.muted}>L’envoi nécessite une connexion Internet. En cas d’échec, votre texte reste affiché pour réessayer.</Text>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (theme: ThemeTokens) => StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg, padding: spacing.lg },
  back: { color: theme.accent, fontWeight: '700' },
  h1: { color: theme.text, fontSize: typography.sizes.display, fontWeight: '800' },
  intro: { color: theme.text, fontSize: typography.sizes.body, lineHeight: typography.lineHeights.body },
  notice: { backgroundColor: theme.panel, borderColor: theme.border, borderWidth: 1, borderRadius: radii.md, padding: spacing.regular, gap: spacing.sm },
  noticeText: { color: theme.muted, fontSize: typography.sizes.small, lineHeight: typography.lineHeights.small },
  label: { color: theme.text, fontSize: typography.sizes.bodyStrong, fontWeight: '700', marginTop: spacing.xs },
  optional: { color: theme.muted, fontSize: typography.sizes.small, fontWeight: '400' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { borderWidth: 1, borderColor: theme.border, borderRadius: radii.xlSmall, paddingVertical: spacing.sm, paddingHorizontal: spacing.md, backgroundColor: theme.panel },
  chipActive: { borderColor: theme.accent, backgroundColor: theme.accentSurface },
  chipText: { color: theme.muted, fontSize: typography.sizes.helper, fontWeight: '600' },
  chipTextActive: { color: theme.accent },
  input: {
    minHeight: 140, backgroundColor: theme.panel, borderColor: theme.border, borderWidth: 1, borderRadius: radii.md,
    padding: spacing.regular, color: theme.text, fontSize: typography.sizes.bodyStrong, lineHeight: typography.lineHeights.subtitle,
  },
  counter: { color: theme.muted, fontSize: typography.sizes.caption, textAlign: 'right', marginTop: -6 },
  error: { color: theme.danger, fontSize: typography.sizes.helper, lineHeight: typography.lineHeights.bodySmall },
  send: { backgroundColor: theme.accent, borderRadius: radii.md, padding: spacing.regular, alignItems: 'center', marginTop: spacing.xs },
  sendDisabled: { opacity: 0.4 },
  sendText: { color: theme.onAccent, fontWeight: '800', fontSize: typography.sizes.subtitle },
  muted: { color: theme.muted, fontSize: typography.sizes.small, lineHeight: typography.lineHeights.small },
  success: { backgroundColor: theme.panel, borderColor: theme.accent, borderWidth: 1, borderRadius: radii.md, padding: spacing.lg, gap: spacing.sm },
  successTitle: { color: theme.text, fontSize: typography.sizes.heading, fontWeight: '800' },
  secondary: { borderWidth: 1, borderColor: theme.accent, borderRadius: radii.mdTight, padding: spacing.md, alignItems: 'center', marginTop: spacing.xs },
  secondaryText: { color: theme.accent, fontWeight: '700' },
});
