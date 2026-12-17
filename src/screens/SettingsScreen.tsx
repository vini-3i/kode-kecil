import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { isNativeAvailable } from '../../modules/cora-launcher';
import { useSettings } from '../hooks/useSettings';
import { themes } from '../theme/themes';

export function SettingsScreen() {
  const { theme, settings, update } = useSettings();

  return (
    <ScrollView contentContainerStyle={styles.root}>
      <Text style={[styles.h1, { color: theme.text }]}>Configurações do Cora</Text>

      <Text style={[styles.h2, { color: theme.textMuted }]}>Tema</Text>
      <View style={styles.row}>
        {Object.entries(themes).map(([key, t]) => (
          <Pressable
            key={key}
            onPress={() => update({ themeKey: key })}
            style={[
              styles.chip,
              { backgroundColor: theme.surface, borderColor: settings.themeKey === key ? theme.accent : 'transparent' },
            ]}
          >
            <Text style={{ color: theme.text }}>{t.name}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={[styles.h2, { color: theme.textMuted }]}>Colunas da gaveta</Text>
      <View style={styles.row}>
        {[3, 4, 5].map((n) => (
          <Pressable
            key={n}
            onPress={() => update({ columns: n })}
            style={[
              styles.chip,
              { backgroundColor: theme.surface, borderColor: settings.columns === n ? theme.accent : 'transparent' },
            ]}
          >
            <Text style={{ color: theme.text }}>{n}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={[styles.h2, { color: theme.textMuted }]}>Sobre</Text>
      <Text style={{ color: theme.text }}>Cora Launcher 0.1.0 · Cora 15</Text>
      {!isNativeAvailable && (
        <Text style={{ color: theme.textMuted, marginTop: 8 }}>
          Modo demonstração: o módulo nativo Android não está carregado, então os apps são de exemplo.
        </Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { padding: 20, paddingTop: 56 },
  h1: { fontSize: 26, fontWeight: '700', marginBottom: 24 },
  h2: { fontSize: 13, textTransform: 'uppercase', letterSpacing: 1, marginTop: 20, marginBottom: 10 },
  row: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  chip: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 14, borderWidth: 2 },
});
