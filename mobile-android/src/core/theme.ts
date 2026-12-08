import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { Appearance, StyleSheet, useColorScheme } from 'react-native';
import { MAP_STYLE_URL, MAP_STYLE_URL_DARK } from './config';

export type ThemeMode = 'light' | 'dark' | 'system';

export function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'light' || value === 'dark' || value === 'system';
}

export type ThemeTokens = {
  bg: string;
  panel: string;
  accentSurface: string;
  highlightSurface: string;
  highlightBorder: string;
  warningSurface: string;
  warningText: string;
  track: string;
  onAccent: string;
  onNavy: string;
  navy: string;
  text: string;
  accent: string;
  muted: string;
  border: string;
  danger: string;
  success: string;
  warning: string;
  route: string;
  routeAlt: string;
  trafficUnknown: string;
  trafficFluid: string;
  trafficSlow: string;
  trafficDense: string;
  trafficBlocked: string;
  roadCasing: string;
  mapStyleUrl: string;
  statusBar: 'light' | 'dark';
};

const palettes: Record<'light' | 'dark', ThemeTokens> = {
  light: {
    bg: '#F5F7F6',
    panel: '#FFFFFF',
    accentSurface: '#E8F4EF',
    highlightSurface: '#F6FBF8',
    highlightBorder: '#A8D4C1',
    warningSurface: '#FFF4DF',
    warningText: '#72531B',
    track: '#D8E2DC',
    onAccent: '#FFFFFF',
    onNavy: '#FFFFFF',
    navy: '#102B27',
    text: '#19332F',
    accent: '#176B58',
    muted: '#71817E',
    border: '#E2E9E6',
    danger: '#D75E56',
    success: '#26966B',
    warning: '#E5AA40',
    route: '#176B58',
    routeAlt: '#6C9C86',
    trafficUnknown: '#74847B',
    trafficFluid: '#26966B',
    trafficSlow: '#E5AA40',
    trafficDense: '#D75E56',
    trafficBlocked: '#102B27',
    roadCasing: '#102B27',
    mapStyleUrl: MAP_STYLE_URL,
    statusBar: 'dark',
  },
  dark: {
    bg: '#101B18',
    panel: '#182722',
    accentSurface: '#203D34',
    highlightSurface: '#1E3029',
    highlightBorder: '#3C6B58',
    warningSurface: '#463B20',
    warningText: '#F2D28C',
    track: '#34483F',
    onAccent: '#102B27',
    onNavy: '#101B18',
    navy: '#EAF3EF',
    text: '#E4EFEA',
    accent: '#55C69D',
    muted: '#9BB5AC',
    border: '#315049',
    danger: '#FF7378',
    success: '#4DD69A',
    warning: '#FFC45C',
    route: '#55C69D',
    routeAlt: '#80B69E',
    trafficUnknown: '#8794A5',
    trafficFluid: '#20A979',
    trafficSlow: '#F2A900',
    trafficDense: '#F66B72',
    trafficBlocked: '#0A1511',
    roadCasing: '#07130F',
    mapStyleUrl: MAP_STYLE_URL_DARK,
    statusBar: 'light',
  },
};

export const theme = palettes.light;

export const spacing = {
  hairline: 1,
  micro: 2,
  tiny: 3,
  xs: 4,
  xsPlus: 5,
  tight: 6,
  smTight: 7,
  sm: 8,
  smPlus: 9,
  smWide: 11,
  md: 12,
  mdPlus: 13,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  narrow: 10,
  regular: 14,
  regularPlus: 15,
  xlPlus: 22,
  comfortable: 18,
  xxlPlus: 26,
} as const;

export const typography = {
  sizes: {
    tiny: 9,
    overline: 10,
    caption: 11,
    small: 12,
    helper: 13,
    body: 14,
    bodyStrong: 15,
    subtitle: 16,
    subtitleStrong: 17,
    heading: 18,
    headingStrong: 19,
    titleSmall: 20,
    titleMedium: 21,
    title: 22,
    titleLarge: 24,
    symbol: 25,
    pageTitle: 26,
    heroTitle: 27,
    display: 28,
    icon: 34,
    iconLarge: 36,
    iconExtraLarge: 38,
    mark: 56,
  },
  lineHeights: {
    caption: 16,
    small: 17,
    bodySmall: 18,
    helper: 19,
    body: 20,
    subtitle: 21,
    subtitleLarge: 22,
    leading: 23,
    heading: 24,
    title: 28,
    titleLarge: 32,
    display: 34,
  },
  caption: { fontSize: 11, lineHeight: 16 },
  small: { fontSize: 12, lineHeight: 18 },
  helper: { fontSize: 13, lineHeight: 19 },
  body: { fontSize: 14, lineHeight: 20 },
  subtitle: { fontSize: 16, lineHeight: 22 },
  heading: { fontSize: 18, lineHeight: 24 },
  title: { fontSize: 22, lineHeight: 28 },
  display: { fontSize: 28, lineHeight: 34 },
} as const;

export const radii = {
  micro: 4,
  tiny: 5,
  sm: 10,
  small: 8,
  dot: 9,
  smPlus: 11,
  md: 14,
  mdTight: 12,
  mdPlus: 13,
  lgTight: 15,
  lg: 18,
  lgPlus: 16,
  xl: 24,
  xlSmall: 20,
  hero: 34,
  pill: 999,
} as const;

type ThemeContextValue = {
  mode: ThemeMode;
  colors: ThemeTokens;
  setMode: (mode: ThemeMode) => void;
};

const ThemeContext = createContext<ThemeContextValue>({
  mode: 'light',
  colors: palettes.light,
  setMode: () => undefined,
});

export function ThemeProvider({ children, initialMode = 'system' }: React.PropsWithChildren<{ initialMode?: ThemeMode }>) {
  const systemScheme = useColorScheme();
  const [mode, setMode] = useState<ThemeMode>(initialMode);
  const effectiveMode = mode === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : mode;
  const colors = palettes[effectiveMode];
  const updateMode = useCallback((nextMode: ThemeMode) => {
    setMode(nextMode);
    Appearance.setColorScheme(nextMode === 'system' ? null : nextMode);
  }, []);

  const value = useMemo(() => ({ mode, colors, setMode: updateMode }), [mode, colors, updateMode]);

  return React.createElement(ThemeContext.Provider, { value }, children);
}

export function useThemeTokens(): ThemeTokens {
  return useContext(ThemeContext).colors;
}

export function useThemeMode(): Pick<ThemeContextValue, 'mode' | 'setMode'> {
  const { mode, setMode } = useContext(ThemeContext);
  return { mode, setMode };
}

export function useThemeStyles<T extends StyleSheet.NamedStyles<T>>(
  createStyles: (colors: ThemeTokens) => T,
): T {
  const colors = useThemeTokens();
  return useMemo(() => StyleSheet.create(createStyles(colors)), [colors, createStyles]);
}
