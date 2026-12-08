import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import '../src/feature/sync/backgroundSync'; // définit la tâche d'arrière-plan au chargement
import { useSyncLoop } from '../src/feature/sync/useSyncLoop';
import { isThemeMode, ThemeProvider, useThemeMode, useThemeTokens, type ThemeMode } from '../src/core/theme';
import { readSetting } from '../src/core/localSettings';
import { setDistanceUnit } from '../src/feature/navigation/format';
import { useEffect } from 'react';

type Preferences = { distanceUnit: 'km' | 'mi'; notifications: boolean; themeMode: ThemeMode };
const DEFAULT_PREFERENCES: Preferences = { distanceUnit: 'km', notifications: true, themeMode: 'system' };

function AppLayout() {
  useSyncLoop();
  const colors = useThemeTokens();
  const { setMode } = useThemeMode();
  useEffect(() => {
    void readSetting('preferences', DEFAULT_PREFERENCES)
      .then((preferences) => {
        setDistanceUnit(preferences.distanceUnit);
        setMode(isThemeMode(preferences.themeMode) ? preferences.themeMode : 'system');
      })
      .catch((error: unknown) => console.error('Impossible de charger les préférences Ambotaka.', error));
  }, [setMode]);
  return (
    <>
      <StatusBar style={colors.statusBar} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
    </>
  );
}

export default function Layout() {
  return <ThemeProvider><AppLayout /></ThemeProvider>;
}
