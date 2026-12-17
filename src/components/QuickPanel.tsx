import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { openSystemSettings } from '../../modules/cora-launcher';
import { useSettings } from '../hooks/useSettings';

const TILES = [
  { label: 'Wi-Fi', icon: '📶', action: 'android.settings.WIFI_SETTINGS' },
  { label: 'Bluetooth', icon: '🔵', action: 'android.settings.BLUETOOTH_SETTINGS' },
  { label: 'Dados', icon: '📡', action: 'android.settings.DATA_ROAMING_SETTINGS' },
  { label: 'Tela', icon: '🔆', action: 'android.settings.DISPLAY_SETTINGS' },
  { label: 'Som', icon: '🔊', action: 'android.settings.SOUND_SETTINGS' },
  { label: 'Bateria', icon: '🔋', action: 'android.settings.BATTERY_SAVER_SETTINGS' },
  { label: 'Avião', icon: '✈️', action: 'android.settings.AIRPLANE_MODE_SETTINGS' },
  { label: 'Sistema', icon: '⚙️', action: 'android.settings.SETTINGS' },
];

export function QuickPanel({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { theme } = useSettings();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: theme.background[0] }]}>
        <View style={[styles.handle, { backgroundColor: theme.surfaceStrong }]} />
        <Text style={[styles.title, { color: theme.text }]}>Controles rápidos</Text>
        <View style={styles.grid}>
          {TILES.map((t) => (
            <Pressable
              key={t.label}
              style={[styles.tile, { backgroundColor: theme.surface }]}
              onPress={() => {
                openSystemSettings(t.action);
                onClose();
              }}
            >
              <Text style={styles.icon}>{t.icon}</Text>
              <Text style={[styles.tileLabel, { color: theme.text }]}>{t.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { padding: 20, paddingBottom: 36, borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, marginBottom: 16 },
  title: { fontSize: 18, fontWeight: '600', marginBottom: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: { width: '22%', aspectRatio: 1, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  icon: { fontSize: 24 },
  tileLabel: { fontSize: 11, marginTop: 4 },
});
