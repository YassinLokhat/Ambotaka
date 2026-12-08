import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '../src/core/api';
import { DEFAULT_CENTER } from '../src/core/config';
import { getInstallationId } from '../src/core/installation';
import { radii, typography, spacing, useThemeStyles, useThemeTokens, type ThemeTokens } from '../src/core/theme';
import { MainTabBar } from '../src/feature/navigation/MainTabBar';

function LinkRow({ icon, title, detail, onPress }: { icon: keyof typeof Ionicons.glyphMap; title: string; detail: string; onPress: () => void }) {
  const theme = useThemeTokens();
  const s = useThemeStyles(createStyles);
  return <Pressable accessibilityRole="button" style={s.link} onPress={onPress}><View style={s.linkIcon}><Ionicons name={icon} size={19} color={theme.accent} /></View><View style={{ flex: 1 }}><Text style={s.linkTitle}>{title}</Text><Text style={s.linkDetail}>{detail}</Text></View><Ionicons name="chevron-forward" size={18} color={theme.muted} /></Pressable>;
}

export default function ProfileScreen() {
  const theme = useThemeTokens();
  const s = useThemeStyles(createStyles);
  const [installation, setInstallation] = useState('');
  const [connection, setConnection] = useState<'loading' | 'online' | 'offline'>('loading');
  useEffect(() => {
    void getInstallationId().then((id) => setInstallation(`${id.slice(0, 8)}…`));
    void api.getTraffic(DEFAULT_CENTER.lat, DEFAULT_CENTER.lon, 100).then(() => setConnection('online')).catch(() => setConnection('offline'));
  }, []);

  return (
    <SafeAreaView style={s.root} edges={['top']}>
      <ScrollView contentContainerStyle={s.content}>
        <Text style={s.kicker}>AMBOTAKA</Text>
        <Text style={s.title}>Profil</Text>
        <View style={s.identity}>
          <View style={s.avatar}><Text style={s.avatarText}>P</Text></View>
          <View><Text style={s.name}>Profil utilisateur</Text><Text style={s.detail}>Mode invité · Installation {installation || '…'}</Text></View>
          {connection === 'loading' ? <ActivityIndicator color={theme.accent} /> : <Text style={[s.connection, connection === 'online' ? s.online : s.offline]}>{connection === 'online' ? 'En ligne' : 'Hors ligne'}</Text>}
        </View>
        <Text style={s.section}>COMPTE</Text>
        <LinkRow icon="person-outline" title="Informations personnelles" detail="Profil anonyme et données conservées" onPress={() => router.push('/personal-info')} />
        <Text style={s.section}>PRÉFÉRENCES</Text>
        <LinkRow icon="settings-outline" title="Paramètres" detail="Affichage, unités et notifications" onPress={() => router.push('/settings')} />
        <LinkRow icon="notifications-outline" title="Notifications" detail="Alertes et événements récents du serveur" onPress={() => router.push('/notifications')} />
        <Text style={s.section}>CONFIDENTIALITÉ ET AIDE</Text>
        <LinkRow icon="shield-checkmark-outline" title="Confidentialité" detail="Consentements et suppression des données" onPress={() => router.push('/privacy')} />
        <LinkRow icon="help-circle-outline" title="Aide et assistance" detail="Localisation, trajets et signalements" onPress={() => router.push('/help')} />
        <LinkRow icon="chatbubble-ellipses-outline" title="Envoyer un retour" detail="Aider à améliorer l’application" onPress={() => router.push('/feedback')} />
        <LinkRow icon="information-circle-outline" title="À propos d’Ambotaka" detail="Sources cartographiques et informations" onPress={() => router.push('/about')} />
      </ScrollView>
      <MainTabBar active="profile" />
    </SafeAreaView>
  );
}

const createStyles = (theme: ThemeTokens) => StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  content: { padding: spacing.comfortable, paddingBottom: 100, gap: spacing.md },
  kicker: { color: theme.muted, fontSize: typography.sizes.overline, fontWeight: '800', letterSpacing: 1.2, marginTop: spacing.narrow },
  title: { color: theme.navy, fontSize: typography.sizes.display, fontWeight: '800', marginBottom: spacing.tight },
  identity: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg, borderRadius: radii.lg, backgroundColor: theme.panel, borderWidth: 1, borderColor: theme.border },
  avatar: { width: 52, height: 52, borderRadius: radii.lg, backgroundColor: theme.accentSurface, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: theme.accent, fontSize: typography.sizes.symbol, fontWeight: '900' },
  name: { color: theme.navy, fontSize: typography.sizes.subtitleStrong, fontWeight: '800' },
  detail: { color: theme.muted, fontSize: typography.sizes.small, lineHeight: typography.lineHeights.bodySmall, marginTop: spacing.tiny },
  connection: { marginLeft: 'auto', fontSize: typography.sizes.caption, fontWeight: '800' },
  online: { color: theme.success },
  offline: { color: theme.danger },
  section: { color: theme.muted, fontSize: typography.sizes.overline, fontWeight: '900', letterSpacing: 1.1, marginTop: spacing.narrow },
  link: { minHeight: 70, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.regular, borderRadius: radii.lgTight, backgroundColor: theme.panel, borderWidth: 1, borderColor: theme.border },
  linkIcon: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: radii.smPlus, backgroundColor: theme.accentSurface },
  linkTitle: { color: theme.navy, fontSize: typography.sizes.body, fontWeight: '800' },
  linkDetail: { color: theme.muted, fontSize: typography.sizes.caption, marginTop: spacing.tiny },
  chevron: { color: theme.muted, fontSize: typography.sizes.titleLarge },
  about: { marginTop: spacing.sm, padding: spacing.lg, gap: spacing.xs, borderRadius: radii.lgTight, backgroundColor: theme.panel },
  aboutTitle: { color: theme.navy, fontSize: typography.sizes.body, fontWeight: '800' },
  version: { color: theme.muted, fontSize: typography.sizes.caption, marginTop: spacing.xsPlus },
});
