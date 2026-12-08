import { router } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radii, typography, spacing, useThemeStyles, useThemeTokens, type ThemeTokens } from '../../core/theme';

export type MainTab = 'map' | 'trips' | 'incidents' | 'history' | 'profile';

const TABS: { id: MainTab; label: string; icon: keyof typeof Ionicons.glyphMap; path: string }[] = [
  { id: 'map', label: 'Carte', icon: 'map-outline', path: '/' },
  { id: 'trips', label: 'Trajets', icon: 'navigate-outline', path: '/trips' },
  { id: 'incidents', label: 'Incidents', icon: 'alert-circle-outline', path: '/incidents' },
  { id: 'history', label: 'Historique', icon: 'time-outline', path: '/history' },
  { id: 'profile', label: 'Profil', icon: 'person-outline', path: '/profile' },
];

export function MainTabBar({ active }: { active: MainTab }) {
  const theme = useThemeTokens();
  const s = useThemeStyles(createStyles);
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.bar, { paddingBottom: Math.max(insets.bottom, 8) }]} accessibilityRole="tablist">
      {TABS.map((tab) => {
        const selected = tab.id === active;
        return (
          <Pressable
            key={tab.id}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected }}
            onPress={() => { if (!selected) router.replace(tab.path as never); }}
            style={s.item}
          >
            <Ionicons name={tab.icon} size={typography.sizes.titleSmall} color={selected ? theme.accent : theme.muted} />
            <Text style={[s.label, selected && s.selected]} numberOfLines={1}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const createStyles = (theme: ThemeTokens) => StyleSheet.create({
  bar: {
    position: 'absolute', bottom: 0, left: 0, right: 0, zIndex: 20,
    minHeight: 68, paddingTop: spacing.smTight, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-around', backgroundColor: theme.panel,
    borderTopWidth: 1, borderTopColor: theme.border,
    shadowColor: theme.navy, shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: -3 },
    elevation: 8,
  },
  item: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', gap: spacing.micro },
  label: { color: theme.muted, fontSize: typography.sizes.overline, fontWeight: '600' },
  selected: { color: theme.accent },
});
