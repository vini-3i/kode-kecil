import { BlurView } from 'expo-blur';
import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { useSettings } from '../hooks/useSettings';

type Props = {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  radius?: number;
  intensity?: number;
};

/** Superfície de vidro fosco: blur + brilho na borda. Sem blur (opção em Ajustes) vira um painel translúcido. */
export function Glass({ children, style, radius = 28, intensity = 40 }: Props) {
  const { glass, settings } = useSettings();
  return (
    <View style={[{ borderRadius: radius, overflow: 'hidden' }, style]}>
      {settings.blur && (
        <BlurView intensity={intensity} tint={glass.tint} style={StyleSheet.absoluteFill} />
      )}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: settings.blur ? glass.fill : glass.fillSolid }]} />
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { borderRadius: radius, borderWidth: StyleSheet.hairlineWidth * 2, borderColor: glass.border }]}
      />
      {children}
    </View>
  );
}
