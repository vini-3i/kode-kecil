import * as Battery from 'expo-battery';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { InstalledApp, openSystemSettings } from '../../modules/cora-launcher';
import { AppIcon } from '../components/AppIcon';
import { Glass } from '../components/Glass';
import { Icon, IconName } from '../components/Icon';
import { Reveal } from '../components/Reveal';
import { Text } from '../components/Text';
import { tap } from '../haptics';
import { useNotifications } from '../hooks/useNotifications';
import { TodayWidget, useSettings } from '../hooks/useSettings';
import { TOP_INSET } from '../layout';
import { motion } from '../theme/tokens';

function useNow() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);
  return now;
}

const greeting = (h: number) => (h < 5 ? 'Boa madrugada' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite');

function Card({ title, icon, children, onPress, style, delay }: { title: string; icon: IconName; children: React.ReactNode; onPress?: () => void; style?: object; delay: number }) {
  const { glass, settings } = useSettings();
  const body = (
    <Glass radius={24}>
      <View style={{ padding: 16, gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Icon name={icon} size={12} color={settings.accent} />
          <Text style={{ color: glass.muted, fontSize: 12, fontWeight: '700', letterSpacing: 1 }}>{title.toUpperCase()}</Text>
        </View>
        {children}
      </View>
    </Glass>
  );
  return (
    <Reveal delay={delay} style={style}>
      {onPress ? (
        <Pressable onPress={() => { tap(); onPress(); }} accessibilityRole="button" accessibilityLabel={title}>{body}</Pressable>
      ) : (
        body
      )}
    </Reveal>
  );
}

function Bar({ pct, color, track }: { pct: number; color: string; track: string }) {
  return (
    <View style={{ height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: track }}>
      <View style={{ height: 6, borderRadius: 3, width: `${Math.max(0, Math.min(100, pct))}%`, backgroundColor: color }} />
    </View>
  );
}

const SHORTCUTS: { label: string; icon: IconName; action: string }[] = [
  { label: 'Wi-Fi', icon: 'wifi', action: 'android.settings.WIFI_SETTINGS' },
  { label: 'Bluetooth', icon: 'bluetooth-b', action: 'android.settings.BLUETOOTH_SETTINGS' },
  { label: 'Tela', icon: 'sun', action: 'android.settings.DISPLAY_SETTINGS' },
  { label: 'Som', icon: 'volume-high', action: 'android.settings.SOUND_SETTINGS' },
];

type Props = {
  apps: InstalledApp[];
  onOpen: (a: InstalledApp) => void;
  onLongPress: (a: InstalledApp) => void;
  onOpenCentral: () => void;
};

/** Painel "Hoje" (à esquerda da tela inicial): saudação, data e widgets configuráveis. */
export function TodayPage({ apps, onOpen, onLongPress, onOpenCentral }: Props) {
  const { glass, settings } = useSettings();
  const now = useNow();
  const level = Battery.useBatteryLevel();
  const charging = Battery.useBatteryState() === Battery.BatteryState.CHARGING;
  const { items, granted } = useNotifications();

  const frequent = useMemo(
    () =>
      [...apps]
        .filter((a) => (settings.launchCounts[a.packageName] ?? 0) > 0)
        .sort((a, b) => (settings.launchCounts[b.packageName] ?? 0) - (settings.launchCounts[a.packageName] ?? 0))
        .slice(0, 4),
    [apps, settings.launchCounts]
  );

  const dayPct = Math.round(((now.getHours() * 60 + now.getMinutes()) / 1440) * 100);
  const batPct = Math.round(level * 100);
  const w = settings.todayWidgets;
  const has = (k: TodayWidget) => w.includes(k);

  return (
    <ScrollView contentContainerStyle={{ paddingTop: TOP_INSET + 24, paddingHorizontal: 18, paddingBottom: 160, gap: 12 }} showsVerticalScrollIndicator={false}>
      <Reveal>
        <Text style={styles.greet}>{greeting(now.getHours())}</Text>
        <Text style={styles.date}>{now.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</Text>
      </Reveal>

      {(has('battery') || has('day')) && (
        <View style={{ flexDirection: 'row', gap: 12 }}>
          {has('battery') && (
            <Card title="Bateria" icon={charging ? 'bolt' : 'battery-three-quarters'} delay={motion.stagger} style={{ flex: 1 }}>
              <Text style={[styles.big, { color: glass.text }]}>{level >= 0 ? `${batPct}%` : '—'}</Text>
              <Bar pct={level >= 0 ? batPct : 0} color={charging ? '#34C759' : batPct <= 20 ? '#FF453A' : settings.accent} track={glass.border} />
              <Text style={{ color: glass.muted, fontSize: 12 }}>{charging ? 'Carregando' : 'Na bateria'}</Text>
            </Card>
          )}
          {has('day') && (
            <Card title="Dia" icon="hourglass-half" delay={motion.stagger * 2} style={{ flex: 1 }}>
              <Text style={[styles.big, { color: glass.text }]}>{dayPct}%</Text>
              <Bar pct={dayPct} color={settings.accent} track={glass.border} />
              <Text style={{ color: glass.muted, fontSize: 12 }}>{`${24 - now.getHours() - 1} h ${60 - now.getMinutes()} min restantes`}</Text>
            </Card>
          )}
        </View>
      )}

      {has('notifications') && (
        <Card title="Notificações" icon="bell" delay={motion.stagger * 3} onPress={onOpenCentral}>
          {!granted ? (
            <Text style={{ color: glass.text, fontSize: 15 }}>Ative o acesso para ver suas notificações aqui.</Text>
          ) : items.length === 0 ? (
            <Text style={{ color: glass.text, fontSize: 15 }}>Tudo em dia ✓</Text>
          ) : (
            <View style={{ gap: 6 }}>
              <Text style={{ color: glass.text, fontSize: 15, fontWeight: '600' }}>{`${items.length} notificaç${items.length === 1 ? 'ão' : 'ões'}`}</Text>
              {items.slice(0, 3).map((n) => (
                <Text key={n.key} numberOfLines={1} style={{ color: glass.muted, fontSize: 13 }}>
                  {`${n.appName} · ${n.title || n.text}`}
                </Text>
              ))}
            </View>
          )}
        </Card>
      )}

      {has('frequent') && (
        <Card title="Mais usados" icon="star" delay={motion.stagger * 4}>
          {frequent.length === 0 ? (
            <Text style={{ color: glass.muted, fontSize: 14 }}>Os apps que você mais abre aparecem aqui.</Text>
          ) : (
            <View style={{ flexDirection: 'row' }}>
              {frequent.map((a, i) => (
                <AppIcon key={a.packageName} app={a} index={i} size={50} onPress={onOpen} onLongPress={onLongPress} />
              ))}
              {Array.from({ length: 4 - frequent.length }, (_, k) => <View key={k} style={{ flex: 1 }} />)}
            </View>
          )}
        </Card>
      )}

      {has('shortcuts') && (
        <Card title="Atalhos" icon="sliders" delay={motion.stagger * 5}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {SHORTCUTS.map((s) => (
              <Pressable
                key={s.label}
                onPress={() => { tap(); openSystemSettings(s.action); }}
                accessibilityRole="button"
                accessibilityLabel={s.label}
                style={[styles.short, { borderColor: glass.border }]}
              >
                <Icon name={s.icon} size={18} color={glass.text} />
                <Text style={{ color: glass.text, fontSize: 11, marginTop: 6, fontWeight: '500' }}>{s.label}</Text>
              </Pressable>
            ))}
          </View>
        </Card>
      )}

      {w.length === 0 && (
        <Text style={{ color: 'rgba(255,255,255,0.7)', textAlign: 'center', marginTop: 20 }}>Escolha widgets em Ajustes → Hoje.</Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  greet: { color: '#fff', fontSize: 34, fontWeight: '700', letterSpacing: -0.8 },
  date: { color: 'rgba(255,255,255,0.75)', fontSize: 16, fontWeight: '500', textTransform: 'capitalize', marginTop: 2, marginBottom: 8 },
  big: { fontSize: 36, fontWeight: '700', letterSpacing: -1 },
  short: { flex: 1, minHeight: 68, borderRadius: 18, borderWidth: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.05)' },
});
