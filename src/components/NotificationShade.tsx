import { AnimatePresence, MotiView } from 'moti';
import { Reveal } from './Reveal';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, AppState, Image, PanResponder, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import {
  CoraNotification, InstalledApp, clearNotifications, dismissNotification, getNotifications,
  isNotificationAccessGranted, onNotificationsChanged, openNotification, openNotificationAccessSettings,
  openSystemSettings,
} from '../../modules/cora-launcher';
import { useSettings } from '../hooks/useSettings';
import { select, tap } from '../haptics';
import { TOP_INSET } from '../layout';
import { motion, timing } from '../theme/tokens';
import { Glass } from './Glass';
import { Icon, IconName } from './Icon';
import { Text } from './Text';

const TILES: { label: string; icon: IconName; action: string }[] = [
  { label: 'Wi-Fi', icon: 'wifi', action: 'android.settings.WIFI_SETTINGS' },
  { label: 'Bluetooth', icon: 'bluetooth-b', action: 'android.settings.BLUETOOTH_SETTINGS' },
  { label: 'Dados', icon: 'tower-cell', action: 'android.settings.DATA_ROAMING_SETTINGS' },
  { label: 'Avião', icon: 'plane', action: 'android.settings.AIRPLANE_MODE_SETTINGS' },
  { label: 'Tela', icon: 'sun', action: 'android.settings.DISPLAY_SETTINGS' },
  { label: 'Som', icon: 'volume-high', action: 'android.settings.SOUND_SETTINGS' },
  { label: 'Bateria', icon: 'battery-half', action: 'android.settings.BATTERY_SAVER_SETTINGS' },
  { label: 'Sistema', icon: 'sliders', action: 'android.settings.SETTINGS' },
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
  const [openCount, setOpenCount] = useState(0);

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
    if (open) {
      refresh();
      setOpenCount((c) => c + 1);
    }
  }, [open, refresh]);

  // Arrastar a alça de baixo para cima fecha a central.
  const closer = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderMove: (_, g) => progress.setValue(Math.max(0, Math.min(1, 1 + g.dy / height))),
      onPanResponderRelease: (_, g) =>
        g.dy < -height * 0.15 || g.vy < -0.5 ? onClose() : Animated.spring(progress, { toValue: 1, useNativeDriver: true, bounciness: 0 }).start(),
    })
  ).current;

  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [-height, 0] });
  const Wrapper: React.ComponentType<any> = settings.animations === 'none' ? View : MotiView;
  const iconOf = (pkg: string) => apps.find((a) => a.packageName === pkg)?.icon;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={open ? 'auto' : 'none'}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.45)', opacity: progress }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Fechar central" />
      </Animated.View>

      <Animated.View style={[styles.shade, { height, transform: [{ translateY }] }]}>
        <Glass radius={0} intensity={85} style={{ flex: 1 }}>
          <View className="flex-row items-center justify-between px-5 pb-2" style={{ paddingTop: TOP_INSET + 6 }}>
            <Text className="text-title" style={{ color: glass.text, fontWeight: '700' }}>Central</Text>
            <Pressable
              onPress={() => {
                tap();
                onOpenSettings();
              }}
              accessibilityRole="button"
              accessibilityLabel="Ajustes do Cora"
              className="items-center justify-center rounded-full border"
              style={{ width: 44, height: 44, borderColor: glass.border }}
            >
              <Icon name="gear" size={18} color={glass.text} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
            <View className="flex-row flex-wrap" style={{ gap: 10 }}>
              {TILES.map((t, i) => (
                <Reveal key={`${t.label}-${openCount}`} delay={i * motion.stagger} style={{ width: '23%' }}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t.label}
                    onPress={() => {
                      tap();
                      openSystemSettings(t.action);
                      onClose();
                    }}
                    className="items-center justify-center rounded-card border"
                    style={{ aspectRatio: 1.05, borderColor: glass.border, backgroundColor: 'rgba(255,255,255,0.06)' }}
                  >
                    <Icon name={t.icon} size={20} color={glass.text} />
                    <Text className="text-caption mt-2" style={{ color: glass.text, fontWeight: '500' }}>{t.label}</Text>
                  </Pressable>
                </Reveal>
              ))}
            </View>

            <View className="flex-row items-center justify-between mt-6 mb-3">
              <Text className="text-caption" style={{ color: glass.muted, fontWeight: '700', letterSpacing: 1.2 }}>NOTIFICAÇÕES</Text>
              {items.length > 0 && (
                <Pressable onPress={() => { select(); clearNotifications(); }} hitSlop={12} accessibilityRole="button">
                  <Text className="text-footnote" style={{ color: settings.accent, fontWeight: '600' }}>Limpar tudo</Text>
                </Pressable>
              )}
            </View>

            {!granted && (
              <Pressable onPress={openNotificationAccessSettings} className="rounded-card border p-4 mb-3" style={{ borderColor: settings.accent }} accessibilityRole="button">
                <View className="flex-row items-center" style={{ gap: 10 }}>
                  <Icon name="bell" size={16} color={settings.accent} />
                  <Text className="text-headline" style={{ color: glass.text, fontWeight: '600' }}>Ative o acesso a notificações</Text>
                </View>
                <Text className="text-footnote mt-1" style={{ color: glass.muted }}>
                  Toque aqui e permita “Cora Launcher” para ver as notificações nesta tela.
                </Text>
              </Pressable>
            )}

            {granted && items.length === 0 && (
              <View className="items-center mt-6" style={{ gap: 10 }}>
                <Icon name="bell-slash" size={26} color={glass.muted} />
                <Text className="text-body" style={{ color: glass.muted }}>Tudo em dia</Text>
              </View>
            )}

            <AnimatePresence>
              {items.map((n, i) => {
                const icon = iconOf(n.packageName);
                return (
                  <Wrapper
                    key={n.key}
                    {...(settings.animations === 'none'
                      ? {}
                      : {
                          from: { opacity: 0, translateX: -24 },
                          animate: { opacity: 1, translateX: 0 },
                          exit: { opacity: 0, translateX: 60 },
                          transition: timing({ duration: settings.animations === 'reduced' ? 120 : motion.base, delay: Math.min(i, 6) * motion.stagger }),
                        })}
                  >
                    <Pressable
                      className="flex-row items-center rounded-card border p-3 mb-2.5"
                      style={{ gap: 12, borderColor: glass.border, backgroundColor: 'rgba(255,255,255,0.06)' }}
                      accessibilityRole="button"
                      accessibilityLabel={`${n.appName}: ${n.title}. ${n.text}`}
                      onPress={() => {
                        tap();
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
                        <View className="flex-row justify-between" style={{ gap: 8 }}>
                          <Text className="text-caption" style={{ color: glass.muted, fontWeight: '500' }} numberOfLines={1}>{n.appName}</Text>
                          <Text className="text-caption" style={{ color: glass.muted }}>{timeAgo(n.time)}</Text>
                        </View>
                        {!!n.title && <Text className="text-body" style={{ color: glass.text, fontWeight: '600' }} numberOfLines={1}>{n.title}</Text>}
                        {!!n.text && <Text className="text-footnote" style={{ color: glass.muted }} numberOfLines={2}>{n.text}</Text>}
                      </View>
                      <Pressable
                        onPress={() => { select(); dismissNotification(n.key); }}
                        accessibilityRole="button"
                        accessibilityLabel="Dispensar notificação"
                        className="items-center justify-center"
                        style={{ width: 44, height: 44 }}
                      >
                        <Icon name="xmark" size={14} color={glass.muted} />
                      </Pressable>
                    </Pressable>
                  </Wrapper>
                );
              })}
            </AnimatePresence>
          </ScrollView>

          <View {...closer.panHandlers} className="items-center" style={{ paddingVertical: 16 }}>
            <View style={{ width: 44, height: 5, borderRadius: 3, backgroundColor: glass.muted, opacity: 0.6 }} />
          </View>
        </Glass>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  shade: { position: 'absolute', top: 0, left: 0, right: 0, borderBottomLeftRadius: 32, borderBottomRightRadius: 32, overflow: 'hidden' },
  nIcon: { width: 40, height: 40, borderRadius: 10 },
});
