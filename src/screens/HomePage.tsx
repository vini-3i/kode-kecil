import React from 'react';
import { StyleSheet, View } from 'react-native';
import { InstalledApp } from '../../modules/cora-launcher';
import { AppIcon } from '../components/AppIcon';
import { ClockWidget, DayWidget, ProgressWidget } from '../components/Widgets';
import { useSettings } from '../hooks/useSettings';

export const COLS = 4;

type Props = {
  apps: InstalledApp[];
  first: boolean;
  onOpen: (a: InstalledApp) => void;
  onLongPress: (a: InstalledApp) => void;
};

/** Uma página da tela inicial: grade de ícones (e widgets na primeira). */
export function HomePage({ apps, first, onOpen, onLongPress }: Props) {
  const { settings } = useSettings();
  const rows: InstalledApp[][] = [];
  for (let i = 0; i < apps.length; i += COLS) rows.push(apps.slice(i, i + COLS));

  return (
    <View style={styles.page}>
      {first && (
        <>
          <ClockWidget />
          <View style={styles.widgets}>
            <DayWidget />
            <ProgressWidget />
          </View>
        </>
      )}
      {rows.map((row, i) => (
        <View key={i} style={styles.row}>
          {row.map((a) => (
            <AppIcon key={a.packageName} app={a} size={settings.iconSize} onPress={onOpen} onLongPress={onLongPress} />
          ))}
          {Array.from({ length: COLS - row.length }, (_, k) => (
            <View key={`e${k}`} style={{ flex: 1 }} />
          ))}
        </View>
      ))}
    </View>
  );
}

/** Quantos ícones cabem por página (a primeira tem menos por causa dos widgets). */
export function pageCapacity(height: number, iconSize: number, first: boolean) {
  const rowH = iconSize + 38;
  const reserved = first ? 400 : 150; // status bar, relógio/widgets, dock e pontos
  return Math.max(1, Math.floor((height - reserved) / rowH)) * COLS;
}

const styles = StyleSheet.create({
  page: { flex: 1, paddingTop: 44, paddingHorizontal: 10 },
  widgets: { flexDirection: 'row', gap: 12, paddingHorizontal: 8, marginBottom: 14 },
  row: { flexDirection: 'row' },
});
