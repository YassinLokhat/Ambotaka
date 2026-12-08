import * as Crypto from 'expo-crypto';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { api, ApiError, Incident, IncidentType } from '../../core/api';
import { radii, spacing, typography, useThemeStyles, useThemeTokens, type ThemeTokens } from '../../core/theme';
import { enqueueReport } from '../sync/reportQueue';
import { RoadMap } from '../map/RoadMap';
import { TYPE_LABEL, TYPES } from './labels';

interface Props {
  visible: boolean;
  position: { lat: number; lon: number } | null;
  onClose: () => void;
  onDone: (incident: Incident, merged: boolean) => void;
  onQueued?: () => void;
}

type Stage = 'details' | 'position' | 'review' | 'done';

export function ReportModal({ visible, position, onClose, onDone, onQueued }: Props) {
  const theme = useThemeTokens();
  const s = useThemeStyles(createStyles);
  const [stage, setStage] = useState<Stage>('details');
  const [type, setType] = useState<IncidentType | null>(null);
  const [description, setDescription] = useState('');
  const [draftPosition, setDraftPosition] = useState(position);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completionMessage, setCompletionMessage] = useState('');
  const reportId = useRef<string | null>(null);
  const wasVisible = useRef(false);

  useEffect(() => {
    if (!visible) {
      wasVisible.current = false;
      return;
    }
    if (!wasVisible.current) {
      setStage('details');
      setType(null);
      setDescription('');
      setDraftPosition(position);
      setError(null);
      setCompletionMessage('');
      reportId.current = null;
    }
    wasVisible.current = true;
  }, [visible, position]);

  const close = () => {
    if (stage === 'done') {
      onClose();
      return;
    }
    if (stage !== 'details' || type || description.trim()) {
      Alert.alert('Abandonner le signalement ?', 'Les informations saisies ne seront pas conservées.', [
        { text: 'Continuer', style: 'cancel' },
        { text: 'Abandonner', style: 'destructive', onPress: onClose },
      ]);
      return;
    }
    onClose();
  };

  const openReview = () => {
    if (!type) {
      setError('Choisissez une catégorie pour continuer.');
      return;
    }
    setError(null);
    setStage('position');
  };

  const confirmPosition = () => {
    if (!draftPosition) {
      setError('Choisissez votre position sur la carte avant de continuer.');
      return;
    }
    setError(null);
    setStage('review');
  };

  const send = async () => {
    if (!type || !draftPosition || sending) return;
    setSending(true);
    setError(null);
    const clientReportId = reportId.current ?? Crypto.randomUUID();
    reportId.current = clientReportId;
    const observedAt = Date.now();
    const text = description.trim() || undefined;
    try {
      const result = await api.createReport({
        type,
        description: text,
        ...draftPosition,
        clientReportId,
        observedAt: new Date(observedAt).toISOString(),
      });
      setCompletionMessage(result.report.mergedIntoExisting
        ? 'Votre signalement a complété un incident déjà signalé à proximité.'
        : 'Votre signalement a été envoyé. Il sera vérifié par la communauté.');
      setStage('done');
      onDone(result.incident, result.report.mergedIntoExisting);
    } catch (caught) {
      if (caught instanceof ApiError && caught.code === 'NETWORK_ERROR') {
        try {
          await enqueueReport({ clientReportId, type, description: text, ...draftPosition, observedAt });
          setCompletionMessage('Votre signalement est enregistré sur cet appareil et sera envoyé au retour de la connexion.');
          setStage('done');
          onQueued?.();
        } catch (queueError) {
          setError(queueError instanceof Error
            ? `Le signalement n’a pas pu être mis en attente : ${queueError.message}`
            : 'Le signalement n’a pas pu être mis en attente.');
        }
      } else {
        setError(caught instanceof Error ? caught.message : 'Le signalement n’a pas pu être envoyé.');
      }
    } finally {
      setSending(false);
    }
  };

  const title = stage === 'details' ? 'Signaler un incident'
    : stage === 'position' ? 'Choisir la position'
    : stage === 'review' ? 'Vérifier le signalement'
    : 'Signalement envoyé';
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <View style={s.backdrop}>
        <View style={s.sheet}>
          <View style={s.header}>
            {stage !== 'done' && <Pressable accessibilityLabel="Fermer le signalement" style={s.iconButton} onPress={close}><Text style={s.backText}>‹</Text></Pressable>}
            <Text style={s.title}>{title}</Text>
          </View>
          {stage !== 'done' && stage !== 'position' && (
            <View style={s.progress}><View style={s.progressActive} /><Text style={s.progressText}>1 SUR 2 · INFORMATIONS</Text></View>
          )}
          {stage === 'review' && (
            <View style={s.progress}><View style={s.progressActive} /><Text style={s.progressText}>2 SUR 2 · VÉRIFICATION</Text></View>
          )}

          {stage === 'details' && (
            <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
              <Text style={s.label}>Nature de l’incident</Text>
              <Text style={s.helper}>Choisissez la catégorie qui décrit le mieux ce que vous observez.</Text>
              <View style={s.grid}>
                {TYPES.map((item) => (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: type === item }}
                    key={item}
                    onPress={() => { setType(item); reportId.current = null; setError(null); }}
                    style={[s.chip, type === item && s.chipOn]}
                  >
                    <Text style={[s.chipText, type === item && s.chipTextOn]}>{TYPE_LABEL[item]}</Text>
                  </Pressable>
                ))}
              </View>
              <Text style={s.label}>Description · facultative</Text>
              <TextInput
                accessibilityLabel="Description de l’incident"
                value={description}
                onChangeText={(text) => { setDescription(text); reportId.current = null; }}
                maxLength={300}
                multiline
                placeholder="Décrivez ce que vous observez…"
                placeholderTextColor={theme.muted}
                style={s.input}
              />
              <Text style={s.counter}>{description.length}/300</Text>
              <View style={s.note}><Text style={s.noteText}>Le niveau de confiance sera établi à partir des signalements et confirmations reçus.</Text></View>
            </ScrollView>
          )}

          {stage === 'position' && (
            <View style={s.body}>
              <Text style={s.helper}>Déplacez la carte et touchez la route pour placer le repère.</Text>
              {!position && <View style={s.warning}><Text style={s.warningText}>Autorisation GPS indisponible : choisissez précisément l’emplacement sur la carte.</Text></View>}
              <View style={s.map}><RoadMap
                user={null}
                destination={draftPosition}
                routes={[]}
                selectedId={null}
                onPressMap={(point) => { setDraftPosition(point); reportId.current = null; setError(null); }}
              /></View>
              <View style={s.locationCard}>
                <Text style={s.label}>Position sélectionnée</Text>
                <Text style={s.helper}>{draftPosition
                  ? `${draftPosition.lat.toFixed(5)}, ${draftPosition.lon.toFixed(5)}`
                  : 'Touchez la carte pour choisir un emplacement.'}</Text>
              </View>
            </View>
          )}

          {stage === 'review' && (
            <ScrollView contentContainerStyle={s.body}>
              <View style={s.reviewCard}>
                <Text style={s.label}>Catégorie</Text>
                <View style={s.reviewRow}><Text style={s.reviewText}>{type ? TYPE_LABEL[type] : ''}</Text><Pressable onPress={() => setStage('details')}><Text style={s.edit}>Modifier</Text></Pressable></View>
                <View style={s.divider} />
                <Text style={s.label}>Description</Text>
                <View style={s.reviewRow}><Text style={s.reviewText}>{description.trim() || 'Aucune précision'}</Text><Pressable onPress={() => setStage('details')}><Text style={s.edit}>Modifier</Text></Pressable></View>
                <View style={s.divider} />
                <Text style={s.label}>Localisation</Text>
                <View style={s.map}><RoadMap
                  user={null}
                  destination={draftPosition}
                  routes={[]}
                  selectedId={null}
                  onPressMap={() => setStage('position')}
                /></View>
                <Text style={s.helper}>{draftPosition
                  ? `${draftPosition.lat.toFixed(5)}, ${draftPosition.lon.toFixed(5)}`
                  : 'Position à sélectionner'}</Text>
                <Pressable onPress={() => setStage('position')}><Text style={s.edit}>Modifier la position</Text></Pressable>
              </View>
              <View style={s.note}><Text style={s.noteText}>Votre signalement sera transmis au serveur pour être vérifié par la communauté.</Text></View>
            </ScrollView>
          )}

          {stage === 'done' && (
            <View style={s.success}>
              <View style={s.successIcon}><Text style={s.successMark}>✓</Text></View>
              <Text style={s.label}>Merci pour votre contribution</Text>
              <Text style={s.helper}>{completionMessage}</Text>
              <Pressable style={s.primary} onPress={onClose}><Text style={s.primaryText}>Retour aux incidents</Text></Pressable>
            </View>
          )}

          {error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
          {stage !== 'done' && (
            <View style={s.actions}>
              {stage !== 'details' && <Pressable style={s.secondary} onPress={() => { setError(null); setStage(stage === 'review' ? 'position' : 'details'); }}><Text style={s.secondaryText}>Retour</Text></Pressable>}
              {stage === 'details' && <Pressable style={s.primary} disabled={!type} onPress={openReview}><Text style={s.primaryText}>Choisir la position</Text></Pressable>}
              {stage === 'position' && <Pressable style={s.primary} disabled={!draftPosition} onPress={confirmPosition}><Text style={s.primaryText}>Vérifier le signalement</Text></Pressable>}
              {stage === 'review' && (
                <Pressable style={s.primary} disabled={sending} onPress={() => { void send(); }}>
                  {sending ? <ActivityIndicator color={theme.onAccent} /> : <Text style={s.primaryText}>Envoyer le signalement</Text>}
                </Pressable>
              )}
            </View>
          )}
          {stage !== 'done' && <Pressable onPress={close}><Text style={s.cancel}>Annuler</Text></Pressable>}
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (theme: ThemeTokens) => StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  sheet: { maxHeight: '94%', minHeight: '60%', backgroundColor: theme.panel, borderTopLeftRadius: radii.xl, borderTopRightRadius: radii.xl, padding: spacing.comfortable, gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.narrow },
  iconButton: { width: 40, height: 40, borderRadius: radii.mdPlus, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.bg },
  backText: { color: theme.text, fontSize: typography.sizes.titleLarge },
  title: { flex: 1, color: theme.text, ...typography.subtitle, fontWeight: '800' },
  progress: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  progressActive: { width: 24, height: 4, borderRadius: radii.micro, backgroundColor: theme.accent },
  progressText: { color: theme.muted, fontSize: typography.sizes.overline, fontWeight: '800', letterSpacing: 0.6 },
  body: { gap: spacing.md, paddingBottom: spacing.sm },
  label: { color: theme.text, fontWeight: '800', ...typography.body },
  helper: { color: theme.muted, ...typography.small },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { minHeight: 44, justifyContent: 'center', borderWidth: 1, borderColor: theme.border, borderRadius: radii.md - 2, paddingVertical: spacing.narrow, paddingHorizontal: spacing.md, backgroundColor: theme.bg },
  chipOn: { backgroundColor: theme.accent, borderColor: theme.accent },
  chipText: { color: theme.text, fontWeight: '700', fontSize: typography.sizes.small },
  chipTextOn: { color: theme.onAccent },
  input: { minHeight: 84, color: theme.text, textAlignVertical: 'top', borderWidth: 1, borderColor: theme.border, borderRadius: radii.md - 2, padding: spacing.md, backgroundColor: theme.bg },
  counter: { alignSelf: 'flex-end', color: theme.muted, fontSize: typography.sizes.overline, marginTop: -8 },
  note: { padding: spacing.md, borderRadius: radii.md - 2, backgroundColor: theme.bg },
  noteText: { color: theme.muted, fontSize: typography.sizes.small, lineHeight: typography.lineHeights.small },
  warning: { padding: spacing.md, borderRadius: radii.mdTight, backgroundColor: theme.warningSurface },
  warningText: { color: theme.warningText, fontSize: typography.sizes.small, lineHeight: typography.lineHeights.small },
  map: { height: 210, overflow: 'hidden', borderRadius: radii.md, borderWidth: 1, borderColor: theme.border },
  locationCard: { padding: spacing.md, gap: spacing.xs, borderWidth: 1, borderColor: theme.border, borderRadius: radii.md - 2 },
  reviewCard: { padding: spacing.regular, borderWidth: 1, borderColor: theme.border, borderRadius: radii.md, backgroundColor: theme.panel, gap: spacing.sm },
  reviewRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.narrow },
  reviewText: { flex: 1, color: theme.text, fontSize: typography.sizes.helper },
  edit: { color: theme.accent, fontSize: typography.sizes.small, fontWeight: '800', paddingVertical: spacing.xsPlus },
  divider: { height: 1, backgroundColor: theme.border, marginVertical: spacing.tiny },
  actions: { flexDirection: 'row', gap: spacing.sm },
  primary: { minHeight: 48, flex: 1, justifyContent: 'center', alignItems: 'center', borderRadius: radii.mdPlus, paddingHorizontal: spacing.md, backgroundColor: theme.accent },
  primaryText: { color: theme.onAccent, fontSize: typography.sizes.helper, fontWeight: '800', textAlign: 'center' },
  secondary: { minHeight: 48, minWidth: 86, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: theme.border, borderRadius: radii.mdPlus, paddingHorizontal: spacing.md },
  secondaryText: { color: theme.text, fontWeight: '700' },
  cancel: { color: theme.muted, textAlign: 'center', fontWeight: '600', paddingVertical: spacing.xs },
  error: { color: theme.danger, fontSize: typography.sizes.small },
  success: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: spacing.md, padding: spacing.xl },
  successIcon: { width: 48, height: 48, borderRadius: radii.lgPlus, backgroundColor: theme.bg, alignItems: 'center', justifyContent: 'center' },
  successMark: { color: theme.success, fontSize: typography.sizes.pageTitle, fontWeight: '800' },
});
