import React from 'react';
import { Text as RNText, StyleSheet, TextInput as RNTextInput, TextInputProps, TextProps } from 'react-native';
import { font } from '../theme/tokens';

function familyFor(weight: unknown): string {
  switch (String(weight ?? '400')) {
    case '500': return font.medium;
    case '600': return font.semibold;
    case '700': case '800': case '900': case 'bold': return font.bold;
    default: return font.regular;
  }
}

/** Texto com a fonte Inter: converte fontWeight em família (evita negrito sintético). */
export function Text({ style, ...props }: TextProps) {
  const flat = StyleSheet.flatten(style) ?? {};
  return <RNText {...props} style={[flat, { fontFamily: flat.fontFamily ?? familyFor(flat.fontWeight), fontWeight: undefined }]} />;
}

export function TextInput({ style, ...props }: TextInputProps) {
  const flat = StyleSheet.flatten(style) ?? {};
  return <RNTextInput {...props} style={[flat, { fontFamily: font.regular }]} />;
}
