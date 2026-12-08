import * as Location from 'expo-location';
import * as SecureStore from 'expo-secure-store';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, SafeAreaView, StatusBar, StyleSheet, Switch, Text, View } from 'react-native';
import { radii, typography, spacing, useThemeStyles, useThemeTokens, type ThemeTokens } from '../src/core/theme';
import { setStatisticsConsent } from '../src/feature/traffic/consentStore';

const PAGES = [
  {
    icon: '⌖',
    title: 'Visualisez le trafic',
    body: 'Consultez les conditions de circulation disponibles. Les estimations simulées sont identifiées et ne sont pas des mesures en temps réel.',
  },
  {
    icon: '➤',
    title: 'Choisissez votre itinéraire',
    body: 'Comparez les trajets selon la durée, la distance et les informations de circulation disponibles.',
  },
  {
    icon: '＋',
    title: 'Participez aux informations routières',
    body: 'Les signalements et, si vous le souhaitez, les statistiques de déplacement contribuent à améliorer les informations.',
  },
];

export default function Onboarding() {
  const theme = useThemeTokens();
  const s = useThemeStyles(createStyles);
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [statisticsConsent, setStatisticsConsentValue] = useState(false);
  const [locationDenied, setLocationDenied] = useState(false);

  const finish = async () => {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      await setStatisticsConsent(statisticsConsent, false);
      await SecureStore.setItemAsync('ambotaka.onboarding.completed', 'true');
      router.replace('/');
    } catch {
      setMessage('Impossible d’enregistrer vos choix. Vérifiez le stockage de l’appareil puis réessayez.');
    } finally {
      setBusy(false);
    }
  };

  const requestLocation = async () => {
    setBusy(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        setLocationDenied(true);
        setMessage('Vous pourrez autoriser la localisation plus tard dans les réglages. La carte et la recherche restent accessibles.');
      } else {
        setLocationDenied(false);
        setMessage('');
      }
    } catch {
      setLocationDenied(true);
      setMessage('La permission de localisation n’a pas pu être demandée. Vous pourrez réessayer depuis la carte.');
    } finally {
      setBusy(false);
    }
  };

  const current = PAGES[page];
  return (
    <SafeAreaView style={s.root}>
      <StatusBar barStyle={theme.statusBar === 'dark' ? 'dark-content' : 'light-content'} />
      <View style={s.top}><Text style={s.brand}>AMBOTAKA</Text><Pressable onPress={() => setPage(PAGES.length)}><Text style={s.skip}>Passer</Text></Pressable></View>
      {page < PAGES.length ? (
        <View style={s.content}>
          <View style={s.illustration}>
            <View style={s.roadOne} />
            <View style={s.roadTwo} />
            <View style={s.roadThree} />
            <View style={s.routeTrack}>
              <View style={s.routePin}><Text style={s.illustrationText}>{current.icon}</Text></View>
            </View>
            <View style={s.trafficDot} />
          </View>
          <Text style={s.step}>DÉCOUVRIR AMBOTAKA · {page + 1}/{PAGES.length}</Text>
          <Text style={s.title}>{current.title}</Text>
          <Text style={s.body}>{current.body}</Text>
          <View style={s.dots}>{PAGES.map((_, i) => <View key={i} style={[s.dot, i === page && s.dotActive]} />)}</View>
          <View style={s.actions}>
            {page > 0 && <Pressable style={s.secondary} onPress={() => setPage(page - 1)}><Text style={s.secondaryText}>Précédent</Text></Pressable>}
            <Pressable style={s.primary} onPress={() => setPage(page + 1)}><Text style={s.primaryText}>Suivant</Text></Pressable>
          </View>
        </View>
      ) : (
        <View style={s.content}>
          <View style={s.illustration}><Text style={s.illustrationText}>✓</Text></View>
          <Text style={s.step}>AVANT DE COMMENCER</Text>
          <Text style={s.title}>Vos choix de confidentialité</Text>
          <Text style={s.body}>La localisation sert à centrer la carte et calculer un trajet. Elle peut être refusée, mais votre position ne sera pas disponible.</Text>
          <Pressable style={s.permission} onPress={requestLocation} disabled={busy}>
            <Text style={s.permissionTitle}>Autoriser la localisation</Text>
            <Text style={s.permissionBody}>Permission Android demandée uniquement après votre action.</Text>
          </Pressable>
          {locationDenied && (
            <Pressable style={s.settingsButton} onPress={() => {
              void Linking.openSettings().catch(() => setMessage('Impossible d’ouvrir les réglages Android. Vous pouvez les ouvrir depuis les paramètres de votre appareil.'));
            }}>
              <Text style={s.settingsText}>Ouvrir les réglages Android</Text>
            </Pressable>
          )}
          <View style={s.consent}>
            <View style={s.consentCopy}>
              <Text style={s.permissionTitle}>Contribuer aux statistiques de trafic</Text>
              <Text style={s.permissionBody}>Facultatif et indépendant de l’autorisation GPS. Vous pourrez changer ce choix dans Confidentialité.</Text>
            </View>
            <Switch value={statisticsConsent} onValueChange={setStatisticsConsentValue} trackColor={{ true: theme.accent }} />
          </View>
          {message ? <Text style={s.message}>{message}</Text> : null}
          {busy ? <ActivityIndicator color={theme.accent} /> : (
            <View style={s.actions}>
              <Pressable style={s.secondary} onPress={() => setPage(PAGES.length - 1)}><Text style={s.secondaryText}>Retour</Text></Pressable>
              <Pressable style={s.primary} onPress={() => { void finish(); }}><Text style={s.primaryText}>Continuer vers la carte</Text></Pressable>
            </View>
          )}
        </View>
      )}
    </SafeAreaView>
  );
}

const createStyles = (theme: ThemeTokens) => StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  top: { height: 58, paddingHorizontal: spacing.xlPlus, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { color: theme.navy, fontSize: typography.sizes.bodyStrong, fontWeight: '900', letterSpacing: 1.4 },
  skip: { minWidth: 44, minHeight: 44, textAlign: 'center', textAlignVertical: 'center', color: theme.muted, fontSize: typography.sizes.body, fontWeight: '600', padding: spacing.sm },
  content: { flex: 1, justifyContent: 'center', paddingHorizontal: spacing.xxlPlus, paddingBottom: spacing.xxxl, gap: spacing.lg },
  illustration: { width: '100%', height: 245, borderRadius: radii.xl, backgroundColor: theme.accentSurface, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginBottom: spacing.comfortable, overflow: 'hidden' },
  roadOne: { position: 'absolute', width: 520, height: 34, backgroundColor: theme.panel, transform: [{ rotate: '-28deg' }] },
  roadTwo: { position: 'absolute', width: 420, height: 28, backgroundColor: theme.panel, transform: [{ rotate: '48deg' }] },
  roadThree: { position: 'absolute', width: 500, height: 20, backgroundColor: theme.track, transform: [{ rotate: '8deg' }] },
  routeTrack: { width: 176, height: 124, borderWidth: 5, borderColor: theme.accent, borderRadius: 60, transform: [{ rotate: '-24deg' }], alignItems: 'center', justifyContent: 'center' },
  routePin: { width: 54, height: 54, borderRadius: radii.mdPlus, backgroundColor: theme.panel, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '24deg' }], elevation: 3 },
  illustrationText: { color: theme.accent, fontSize: typography.sizes.heading, fontWeight: '700' },
  trafficDot: { position: 'absolute', width: 12, height: 12, borderRadius: radii.dot, backgroundColor: theme.warning, top: 56, right: 68 },
  step: { color: theme.accent, fontSize: typography.sizes.caption, fontWeight: '800', letterSpacing: 1.2, textAlign: 'center' },
  title: { color: theme.navy, fontSize: typography.sizes.display, lineHeight: typography.lineHeights.display, fontWeight: '800', textAlign: 'center' },
  body: { color: theme.muted, fontSize: typography.sizes.subtitle, lineHeight: typography.lineHeights.leading, textAlign: 'center' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm, marginTop: spacing.sm },
  dot: { width: 8, height: 8, borderRadius: radii.small, backgroundColor: theme.track },
  dotActive: { width: 24, backgroundColor: theme.accent },
  actions: { flexDirection: 'row', gap: spacing.narrow, marginTop: spacing.md },
  primary: { minHeight: 50, flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radii.lgTight, backgroundColor: theme.accent },
  primaryText: { color: theme.onAccent, fontSize: typography.sizes.bodyStrong, fontWeight: '800', textAlign: 'center' },
  secondary: { minHeight: 50, flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.narrow, borderRadius: radii.lgTight, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.panel },
  secondaryText: { color: theme.navy, fontSize: typography.sizes.body, fontWeight: '700', textAlign: 'center' },
  permission: { gap: spacing.xs, padding: spacing.regularPlus, borderWidth: 1, borderColor: theme.border, borderRadius: radii.lgTight, backgroundColor: theme.panel },
  permissionTitle: { color: theme.navy, fontSize: typography.sizes.bodyStrong, fontWeight: '800', textAlign: 'center' },
  permissionBody: { color: theme.muted, fontSize: typography.sizes.small, textAlign: 'center' },
  settingsButton: { alignSelf: 'center', paddingVertical: spacing.sm },
  settingsText: { color: theme.accent, fontWeight: '700' },
  consent: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderWidth: 1, borderColor: theme.border, borderRadius: radii.md, backgroundColor: theme.panel },
  consentCopy: { flex: 1, gap: spacing.xs },
  message: { color: theme.warning, textAlign: 'center', fontSize: typography.sizes.helper },
});
