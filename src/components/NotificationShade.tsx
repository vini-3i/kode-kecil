import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, AppState, Image, Pressable, ScrollView, StyleSheet, Text, View, PanResponder } from 'react-native';
import {
  CoraNotification, InstalledApp, clearNotifications, dismissNotification, getNotifications,
  isNotificationAccessGranted, onNotificationsChanged, openNotification, openNotificationAccessSettings,
  openSystemSettings,
} from '../../modules/cora-launcher';
import { useSettings } from '../hooks/useSettings';
import { TOP_INSET } from '../layout';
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

type Props = {
  /** 0 = fechado, 1 = totalmente aberto (controlado pelo gesto no App) */
  progress: Animated.Value;
  height: number;
  open: boolean;
  apps: InstalledApp[];
  onClose: () => void;
  onOpenSettings: () => void;
};

function timeAgo(t: number) {
  const m = Math.max(0, Math.round((Date.now() - t) / 60000));
  if (m < 1) return 'agora';
  if (m < 60) return `${m} min`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h} h` : `${Math.round(h / 24)} d`;
}

/** Central de notificações do Cora: puxe do topo para baixo. */
export function NotificationShade({ progress, height, open, apps, onClose, onOpenSettings }: Props) {
  const { glass, settings } = useSettings();
  const [items, setItems] = useState<CoraNotification[]>([]);
  const [granted, setGranted] = useState(false);

  const refresh = useCallback(async () => {
    setGranted(isNotificationAccessGranted());
    setItems(await getNotifications());
  }, []);

  useEffect(() => {
    refresh();
    const off = onNotificationsChanged(refresh);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => {
      off();
      sub.remove();
    };
  }, [refresh]);

  useEffect(() => {
    if (open) refresh();
  }, [open, refresh]);

  // Arrastar a alça de baixo para cima fecha a central.
  const closer = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderMove: (_, g) => progress.setValue(Math.max(0, Math.min(1, 1 + g.dy / height))),
      onPanResponderRelease: (_, g) => (g.dy < -height * 0.15 || g.vy < -0.5 ? onClose() : Animated.spring(progress, { toValue: 1, useNativeDriver: true, bounciness: 0 }).start()),
    })
  ).current;

  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [-height, 0] });
  const backdrop = progress.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });
  const iconOf = (pkg: string) => apps.find((a) => a.packageName === pkg)?.icon;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={open ? 'auto' : 'none'}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.45)', opacity: backdrop }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      </Animated.View>

      <Animated.View style={[styles.shade, { height, transform: [{ translateY }] }]}>
        <Glass radius={0} intensity={85} style={{ flex: 1 }}>
          <View style={[styles.header, { paddingTop: TOP_INSET + 6 }]}>
            <Text style={[styles.title, { color: glass.text }]}>Central</Text>
            <Pressable onPress={onOpenSettings} style={[styles.gear, { borderColor: glass.border }]} accessibilityLabel="Ajustes do Cora">
              <Text style={{ fontSize: 18 }}>⚙️</Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
            <View style={styles.tiles}>
              {TILES.map((t) => (
                <Pressable
                  key={t.label}
                  style={[styles.tile, { borderColor: glass.border }]}
                  onPress={() => {
                    openSystemSettings(t.action);
                    onClose();
                  }}
                >
                  <Text style={{ fontSize: 22 }}>{t.icon}</Text>
                  <Text style={[styles.tileLabel, { color: glass.text }]}>{t.label}</Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.sectionRow}>
              <Text style={[styles.section, { color: glass.muted }]}>NOTIFICAÇÕES</Text>
              {items.length > 0 && (
                <Pressable onPress={() => clearNotifications()}>
                  <Text style={{ color: settings.accent, fontWeight: '600' }}>Limpar tudo</Text>
                </Pressable>
              )}
            </View>

            {!granted && (
              <Pressable onPress={openNotificationAccessSettings} style={[styles.card, { borderColor: settings.accent }]}>
                <Text style={[styles.cardTitle, { color: glass.text }]}>Ative o acesso a notificações</Text>
                <Text style={{ color: glass.muted, marginTop: 4 }}>
                  Toque aqui e permita “Cora Launcher” para ver as notificações nesta tela.
                </Text>
              </Pressable>
            )}

            {granted && items.length === 0 && (
              <Text style={{ color: glass.muted, textAlign: 'center', marginTop: 24 }}>Nenhuma notificação</Text>
            )}

            {items.map((n) => {
              const icon = iconOf(n.packageName);
              return (
                <Pressable
                  key={n.key}
                  style={[styles.card, { borderColor: glass.border }]}
                  onPress={() => {
                    openNotification(n.key);
                    onClose();
                  }}
                >
                  {icon ? (
                    <Image source={{ uri: `data:image/png;base64,${icon}` }} style={styles.nIcon} />
                  ) : (
                    <View style={[styles.nIcon, { backgroundColor: settings.accent }]} />
                  )}
                  <View style={{ flex: 1 }}>
                    <View style={styles.nTop}>
                      <Text style={[styles.nApp, { color: glass.muted }]} numberOfLines={1}>{n.appName}</Text>
                      <Text style={[styles.nApp, { color: glass.muted }]}>{timeAgo(n.time)}</Text>
                    </View>
                    {!!n.title && <Text style={[styles.cardTitle, { color: glass.text }]} numberOfLines={1}>{n.title}</Text>}
                    {!!n.text && <Text style={{ color: glass.muted }} numberOfLines={2}>{n.text}</Text>}
                  </View>
                  <Pressable hitSlop={10} onPress={() => dismissNotification(n.key)} style={{ paddingLeft: 10 }}>
                    <Text style={{ color: glass.muted, fontSize: 18 }}>✕</Text>
                  </Pressable>
                </Pressable>
              );
            })}
          </ScrollView>

          <View {...closer.panHandlers} style={styles.grabber}>
            <View style={[styles.grabberBar, { backgroundColor: glass.muted }]} />
          </View>
        </Glass>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  shade: { position: 'absolute', top: 0, left: 0, right: 0, borderBottomLeftRadius: 32, borderBottomRightRadius: 32, overflow: 'hidden' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingBottom: 6 },
  title: { fontSize: 30, fontWeight: '700' },
  gear: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 16, paddingBottom: 24 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { width: '23%', aspectRatio: 1.1, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  tileLabel: { fontSize: 11, marginTop: 4, fontWeight: '500' },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 22, marginBottom: 10 },
  section: { fontSize: 11, fontWeight: '700', letterSpacing: 1.2 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 20, padding: 12, marginBottom: 10, backgroundColor: 'rgba(255,255,255,0.05)' },
  cardTitle: { fontSize: 15, fontWeight: '600' },
  nIcon: { width: 40, height: 40, borderRadius: 10 },
  nTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  nApp: { fontSize: 12, fontWeight: '500' },
  grabber: { alignItems: 'center', paddingVertical: 14 },
  grabberBar: { width: 44, height: 5, borderRadius: 3, opacity: 0.6 },
});
