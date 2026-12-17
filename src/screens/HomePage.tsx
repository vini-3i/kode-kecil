import React from 'react';
import { StyleSheet, View } from 'react-native';
import { InstalledApp } from '../../modules/cora-launcher';
import { AppIcon } from '../components/AppIcon';
import { ClockWidget, Widget } from '../components/Widgets';
import { Settings, useSettings } from '../hooks/useSettings';
import { TOP_INSET } from '../layout';

type Props = {
  apps: InstalledApp[];
  first: boolean;
  onOpen: (a: InstalledApp) => void;
  onLongPress: (a: InstalledApp) => void;
};

const hasWidgets = (s: Settings) => s.widgetLeft !== 'none' || s.widgetRight !== 'none';

export function HomePage({ apps, first, onOpen, onLongPress }: Props) {
  const { settings } = useSettings();
  const cols = settings.columns;
  const rows: InstalledApp[][] = [];
  for (let i = 0; i < apps.length; i += cols) rows.push(apps.slice(i, i + cols));

  return (
    <View style={[styles.page, { paddingTop: TOP_INSET + 8 }]}>
      {first && (
        <>
          <ClockWidget />
          {hasWidgets(settings) && (
            <View style={styles.widgets}>
              <Widget kind={settings.widgetLeft} delay={180} />
              <Widget kind={settings.widgetRight} delay={260} />
            </View>
          )}
        </>
      )}
      {rows.map((row, i) => (
        <View key={i} style={styles.row}>
          {row.map((a, j) => (
            <AppIcon key={a.packageName} app={a} index={i * cols + j} size={settings.iconSize} onPress={onOpen} onLongPress={onLongPress} />
          ))}
          {Array.from({ length: cols - row.length }, (_, k) => (
            <View key={`e${k}`} style={{ flex: 1 }} />
          ))}
        </View>
      ))}
    </View>
  );
}

/** Quantos ícones cabem por página (a primeira tem menos por causa do relógio e dos widgets). */
export function pageCapacity(height: number, width: number, s: Settings, first: boolean) {
  const rowH = s.iconSize + (s.showLabels ? 38 : 22);
  const bottom = (s.showDock ? 106 : 20) + 28 + (s.showSearchPill ? 56 : 0); // dock + pontos + busca
  let top = TOP_INSET + 8;
  if (first) {
    top += s.clockStyle === 'compacto' ? 100 : 160;
    if (hasWidgets(s)) top += (width - 20 - 16 - 12) / 2 + 14;
  }
  return Math.max(1, Math.floor((height - top - bottom) / rowH)) * s.columns;
}

const styles = StyleSheet.create({
  page: { flex: 1, paddingHorizontal: 10 },
  widgets: { flexDirection: 'row', gap: 12, paddingHorizontal: 8, marginBottom: 14 },
  row: { flexDirection: 'row' },
});
