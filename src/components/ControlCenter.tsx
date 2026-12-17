import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { openSystemSettings } from '../../modules/cora-launcher';
import { useSettings } from '../hooks/useSettings';
import { wallpapers } from '../theme/themes';
import { Glass } from './Glass';

const TILES = [
  { label: 'Wi-Fi', icon: '📶', action: 'android.settings.WIFI_SETTINGS' },
  { label: 'Bluetooth', icon: '🔵', action: 'android.settings.BLUETOOTH_SETTINGS' },
  { label: 'Dados', icon: '📡', action: 'android.settings.DATA_ROAMING_SETTINGS' },
  { label: 'Avião', icon: '✈️', action: 'android.settings.AIRPLANE_MODE_SETTINGS' },
  { label: 'Tela', icon: '🔆', action: 'android.settings.DISPLAY_SETTINGS' },
  { label: 'Som', icon: '🔊', action: 'android.settings.SOUND_SETTINGS' },
  { label: 'Bateria', icon: '🔋', action: 'android.settings.BATTERY_SAVER_SETTINGS' },
  { label: 'Sistema', icon: '⚙️', action: 'android.settings.SETTINGS' },
];

/** Central de controle (toque no topo) com atalhos e personalização do Cora. */
export function ControlCenter({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { glass, settings, update } = useSettings();
  const chip = (active: boolean) => ({
    backgroundColor: active ? glass.text : 'transparent',
    borderColor: glass.border,
  });
  const chipText = (active: boolean) => ({ color: active ? (settings.appearance === 'dark' ? '#000' : '#fff') : glass.text });

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={styles.sheetWrap} pointerEvents="box-none">
        <Glass radius={34} intensity={70} style={styles.sheet}>
          <View style={styles.inner}>
            <View style={styles.grid}>
              {TILES.map((t) => (
                <Pressable
                  key={t.label}
                  style={[styles.tile, { borderColor: glass.border }]}
                  onPress={() => {
                    openSystemSettings(t.action);
                    onClose();
                  }}
                >
                  <Text style={styles.icon}>{t.icon}</Text>
                  <Text style={[styles.tileLabel, { color: glass.text }]}>{t.label}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={[styles.h, { color: glass.muted }]}>PAPEL DE PAREDE</Text>
            <View style={styles.row}>
              {Object.entries(wallpapers).map(([k, w]) => (
                <Pressable
                  key={k}
                  onPress={() => update({ wallpaperKey: k })}
                  style={[styles.swatch, { backgroundColor: w.colors[1], borderColor: settings.wallpaperKey === k ? glass.text : 'transparent' }]}
                />
              ))}
            </View>

            <Text style={[styles.h, { color: glass.muted }]}>APARÊNCIA</Text>
            <View style={styles.row}>
              {(['dark', 'light'] as const).map((a) => (
                <Pressable key={a} onPress={() => update({ appearance: a })} style={[styles.pill, chip(settings.appearance === a)]}>
                  <Text style={chipText(settings.appearance === a)}>{a === 'dark' ? 'Escuro' : 'Claro'}</Text>
                </Pressable>
              ))}
              <Pressable onPress={() => update({ showLabels: !settings.showLabels })} style={[styles.pill, chip(settings.showLabels)]}>
                <Text style={chipText(settings.showLabels)}>Nomes</Text>
              </Pressable>
            </View>

            <Text style={[styles.h, { color: glass.muted }]}>TAMANHO DOS ÍCONES</Text>
            <View style={styles.row}>
              {[54, 60, 66].map((s) => (
                <Pressable key={s} onPress={() => update({ iconSize: s })} style={[styles.pill, chip(settings.iconSize === s)]}>
                  <Text style={chipText(settings.iconSize === s)}>{s === 54 ? 'P' : s === 60 ? 'M' : 'G'}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        </Glass>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheetWrap: { flex: 1, justifyContent: 'flex-start', paddingTop: 54, paddingHorizontal: 14 },
  sheet: {},
  inner: { padding: 18 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { width: '23%', aspectRatio: 1, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  icon: { fontSize: 24 },
  tileLabel: { fontSize: 11, marginTop: 4, fontWeight: '500' },
  h: { fontSize: 11, fontWeight: '700', letterSpacing: 1.2, marginTop: 20, marginBottom: 10 },
  row: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  swatch: { width: 40, height: 40, borderRadius: 20, borderWidth: 3 },
  pill: { paddingHorizontal: 18, paddingVertical: 9, borderRadius: 18, borderWidth: 1 },
});
