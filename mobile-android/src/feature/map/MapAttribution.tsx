import React from 'react';
import { Text } from 'react-native';
import { MAP_ATTRIBUTION } from '../../core/config';
import { useThemeTokens } from '../../core/theme';

export function MapAttribution() {
  const theme = useThemeTokens();
  return MAP_ATTRIBUTION ? <Text style={{ color: theme.muted, fontSize: 10, textAlign: 'center' }}>{MAP_ATTRIBUTION}</Text> : null;
}
