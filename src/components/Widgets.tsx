import * as Battery from 'expo-battery';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { WidgetKind, useSettings } from '../hooks/useSettings';
import { capFirst } from '../text';
import { motion } from '../theme/tokens';
import { Glass } from './Glass';
import { Icon } from './Icon';
import { Reveal } from './Reveal';
import { Text } from './Text';

function useNow() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(id);
  }, []);
  return now;
}

const greeting = (h: number) => (h < 5 ? 'Boa madrugada' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite');

/** Relógio: saudação e data aparecem, depois a hora (cada etapa começa quando a anterior assenta). */
export function ClockWidget({ big = false }: { big?: boolean } = {}) {
  const { settings } = useSettings();
  const now = useNow();
  const date = capFirst(now.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }));
  const time = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hour12: !settings.status24h });
  const small = !big && settings.clockStyle === 'compacto';
  return (
    <View style={[styles.clock, small && { paddingTop: 12, paddingBottom: 10 }, big && { alignItems: 'flex-start', paddingTop: 10 }]} accessibilityRole="header" accessibilityLabel={`${time}, ${date}`}>
      <Reveal>
        <Text style={styles.date}>{settings.showGreeting ? `${greeting(now.getHours())} · ${date}` : date}</Text>
      </Reveal>
      <Reveal delay={motion.stagger * 2}>
        <Text style={[styles.time, small && { fontSize: 44, letterSpacing: -1 }, big && { fontSize: 104, letterSpacing: -5 }]}>{time}</Text>
      </Reveal>
    </View>
  );
}

function Card({ delay, children }: { delay: number; children: React.ReactNode }) {
  return (
    <Reveal delay={delay} style={styles.cardWrap}>
      <Glass style={styles.card} radius={26}>
        <View style={styles.cardInner}>{children}</View>
      </Glass>
    </Reveal>
  );
}

function DateCard({ delay }: { delay: number }) {
  const { glass } = useSettings();
  const now = useNow();
  return (
    <Card delay={delay}>
      <Text style={[styles.cardTitle, { color: glass.muted }]}>{now.toLocaleDateString('pt-BR', { month: 'short' }).toUpperCase()}</Text>
      <Text style={[styles.big, { color: glass.text }]}>{now.getDate()}</Text>
      <Text style={[styles.cardSub, { color: glass.muted }]}>{capFirst(now.toLocaleDateString('pt-BR', { weekday: 'long' }))}</Text>
    </Card>
  );
}

function Bar({ pct, color, track }: { pct: number; color: string; track: string }) {
  return (
    <View style={[styles.track, { backgroundColor: track }]}>
      <View style={[styles.fill, { width: `${Math.max(0, Math.min(100, pct))}%`, backgroundColor: color }]} />
    </View>
  );
}

function DayCard({ delay }: { delay: number }) {
  const { glass, settings } = useSettings();
  const now = useNow();
  const pct = Math.round(((now.getHours() * 60 + now.getMinutes()) / 1440) * 100);
  return (
    <Card delay={delay}>
      <Text style={[styles.cardTitle, { color: glass.muted }]}>DIA</Text>
      <Text style={[styles.big, { color: glass.text }]}>{pct}%</Text>
      <Bar pct={pct} color={settings.accent} track={glass.border} />
    </Card>
  );
}

function BatteryCard({ delay }: { delay: number }) {
  const { glass, settings } = useSettings();
  const level = Battery.useBatteryLevel();
  const state = Battery.useBatteryState();
  const known = level >= 0;
  const pct = Math.round(level * 100);
  const charging = state === Battery.BatteryState.CHARGING;
  return (
    <Card delay={delay}>
      <View style={styles.rowBetween}>
        <Text style={[styles.cardTitle, { color: glass.muted }]}>BATERIA</Text>
        {charging && <Icon name="bolt" size={12} color="#4CD964" />}
      </View>
      <Text style={[styles.big, { color: glass.text }]}>{known ? `${pct}%` : '—'}</Text>
      <Bar pct={known ? pct : 0} color={charging ? '#4CD964' : pct <= 20 ? '#FF453A' : settings.accent} track={glass.border} />
    </Card>
  );
}

export function Widget({ kind, delay }: { kind: WidgetKind; delay: number }) {
  switch (kind) {
    case 'date':
      return <DateCard delay={delay} />;
    case 'day':
      return <DayCard delay={delay} />;
    case 'battery':
      return <BatteryCard delay={delay} />;
    default:
      return <View style={{ flex: 1 }} />;
  }
}

const styles = StyleSheet.create({
  clock: { alignItems: 'center', paddingTop: 26, paddingBottom: 18 },
  date: { color: 'rgba(255,255,255,0.85)', fontSize: 16, fontWeight: '500' },
  time: { color: '#fff', fontSize: 84, fontWeight: '700', letterSpacing: -3, marginTop: -4, textShadowColor: 'rgba(0,0,0,0.25)', textShadowRadius: 12 },
  cardWrap: { flex: 1 },
  card: { aspectRatio: 1.45 },
  cardInner: { flex: 1, padding: 14, justifyContent: 'space-between' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  big: { fontSize: 40, fontWeight: '700', letterSpacing: -1 },
  cardSub: { fontSize: 13 },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
});
