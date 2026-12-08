import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { readSetting, writeSetting } from '../src/core/localSettings';
import { isThemeMode, radii, spacing, typography, useThemeMode, useThemeStyles, useThemeTokens, type ThemeMode, type ThemeTokens } from '../src/core/theme';
import { setDistanceUnit } from '../src/feature/navigation/format';

type Preferences = { distanceUnit: 'km' | 'mi'; notifications: boolean; themeMode: ThemeMode };
const DEFAULTS: Preferences = { distanceUnit: 'km', notifications: true, themeMode: 'system' };

export default function SettingsScreen() {
  const theme = useThemeTokens();
  const s = useThemeStyles(createStyles);
  const { setMode } = useThemeMode();
  const [prefs, setPrefs] = useState(DEFAULTS);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    void readSetting('preferences', DEFAULTS).then((value) => {
      const saved = {
        ...DEFAULTS,
        ...value,
        themeMode: isThemeMode(value.themeMode) ? value.themeMode : DEFAULTS.themeMode,
      };
      setPrefs(saved);
      setDistanceUnit(saved.distanceUnit);
      setMode(saved.themeMode);
      setReady(true);
    }).catch((error: unknown) => {
      Alert.alert('Préférences indisponibles', 'Les réglages enregistrés n’ont pas pu être chargés.');
      console.error('Impossible de charger les préférences.', error);
      setReady(true);
    });
  }, [setMode]);

  const update = async (value: Preferences): Promise<boolean> => {
    try {
      await writeSetting('preferences', value);
      setPrefs(value);
      setDistanceUnit(value.distanceUnit);
      return true;
    } catch (error) {
      console.error('Impossible d’enregistrer les préférences.', error);
      Alert.alert('Enregistrement impossible', 'Vos réglages n’ont pas été modifiés. Réessayez.');
      return false;
    }
  };
  const updateTheme = async (themeMode: ThemeMode) => {
    if (await update({ ...prefs, themeMode })) setMode(themeMode);
  };
  const toggleNotifications = async (enabled: boolean) => {
    if (enabled) {
      const current = await Notifications.getPermissionsAsync();
      const permission = current.granted ? current : await Notifications.requestPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Notifications désactivées', 'Autorisez-les dans les réglages Android pour recevoir les alertes.');
        return;
      }
    }
    await update({ ...prefs, notifications: enabled });
  };

  return (
    <SafeAreaView style={s.root} edges={['top']}>
      <ScrollView contentContainerStyle={s.content}>
        <Pressable onPress={() => router.back()}><Text style={s.back}>‹ Profil</Text></Pressable>
        <Text style={s.title}>Paramètres</Text>
        <Text style={s.section}>AFFICHAGE</Text>
        <View style={s.card}>
          <View style={s.languageRow}><Text style={s.label}>Langue de l’interface</Text><Text style={s.languageValue}>Français</Text></View>
          <Text style={s.muted}>La langue disponible actuellement est le français.</Text>
        </View>
        <View style={s.card}>
          <Text style={s.label}>Unité de distance</Text>
          <View style={s.row}>
            {(['km', 'mi'] as const).map((unit) => <Pressable key={unit} style={[s.unit, prefs.distanceUnit === unit && s.unitActive]} onPress={() => { void update({ ...prefs, distanceUnit: unit }); }}><Text style={[s.unitText, prefs.distanceUnit === unit && s.unitTextActive]}>{unit === 'km' ? 'Kilomètres' : 'Miles'}</Text></Pressable>)}
          </View>
          <Text style={s.muted}>Les prochaines distances affichées utiliseront le format sélectionné.</Text>
        </View>
        <Text style={s.section}>NOTIFICATIONS</Text>
        <View style={s.card}>
          <View style={{ flex: 1, gap: 4 }}><Text style={s.label}>Alertes Ambotaka</Text><Text style={s.muted}>Les permissions Android sont contrôlées séparément.</Text></View>
          <Switch value={ready && prefs.notifications} onValueChange={(enabled) => { void toggleNotifications(enabled); }} trackColor={{ true: theme.accent }} />
        </View>
        <Text style={s.section}>SYNCHRONISATION</Text>
        <View style={s.card}><Text style={s.label}>Les incidents et le trafic sont chargés depuis le serveur.</Text><Text style={s.muted}>Les résumés de trajet restent stockés localement sur cet appareil.</Text></View>
        <Text style={s.section}>THÈME</Text>
        <View style={s.card}>
          <Text style={s.label}>Apparence de l’application</Text>
          <View style={s.row}>
            {([
              ['light', 'Clair'],
              ['dark', 'Sombre'],
              ['system', 'Système'],
            ] as const).map(([mode, label]) => (
              <Pressable
                key={mode}
                accessibilityRole="button"
                accessibilityState={{ selected: prefs.themeMode === mode }}
                style={[s.themeOption, prefs.themeMode === mode && s.themeOptionActive]}
                onPress={() => { void updateTheme(mode); }}
              >
                <Text style={[s.unitText, prefs.themeMode === mode && s.unitTextActive]}>{label}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={s.muted}>Le mode système suit l’apparence définie sur votre appareil.</Text>
        </View>
        <Text style={s.version}>Ambotaka · version 0.1.0</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (theme: ThemeTokens) => StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  content: { padding: spacing.comfortable, gap: spacing.md },
  back: { color: theme.accent, fontSize: typography.sizes.bodyStrong, fontWeight: '800', paddingVertical: spacing.tight },
  title: { color: theme.navy, ...typography.display, fontWeight: '800' },
  section: { color: theme.muted, fontSize: typography.sizes.overline, fontWeight: '900', letterSpacing: 1.1, marginTop: spacing.sm },
  card: { padding: spacing.lg, gap: spacing.sm + 1, backgroundColor: theme.panel, borderWidth: 1, borderColor: theme.border, borderRadius: radii.lg },
  label: { color: theme.navy, ...typography.body, fontWeight: '800' },
  muted: { color: theme.muted, ...typography.small },
  languageRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  languageValue: { color: theme.muted, fontSize: typography.sizes.body },
  row: { flexDirection: 'row', gap: spacing.sm },
  unit: { minHeight: 44, flex: 1, justifyContent: 'center', alignItems: 'center', borderRadius: radii.md - 2, borderWidth: 1, borderColor: theme.border },
  unitActive: { backgroundColor: theme.accent, borderColor: theme.accent },
  unitText: { color: theme.navy, fontWeight: '700' },
  unitTextActive: { color: theme.onAccent },
  themeOption: { minHeight: 44, flex: 1, justifyContent: 'center', alignItems: 'center', borderRadius: radii.md - 2, borderWidth: 1, borderColor: theme.border },
  themeOptionActive: { backgroundColor: theme.accent, borderColor: theme.accent },
  version: { color: theme.muted, fontSize: typography.sizes.caption, textAlign: 'center', marginTop: spacing.narrow },
});
