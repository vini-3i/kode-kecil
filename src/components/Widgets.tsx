import { MotiView } from 'moti';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSettings } from '../hooks/useSettings';
import { motion, spring, timing } from '../theme/tokens';
import { Glass } from './Glass';
import { Text } from './Text';

function useNow() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(id);
  }, []);
  return now;
}

/** Linha do tempo de entrada: data → hora → widgets (cada etapa começa quando a anterior assenta). */
export function ClockWidget() {
  const { settings } = useSettings();
  const now = useNow();
  const date = now.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  const time = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hour12: !settings.status24h });
  const small = settings.clockStyle === 'compacto';
  return (
    <View style={[styles.clock, small && { paddingTop: 12, paddingBottom: 10 }]} accessibilityRole="header" accessibilityLabel={`${time}, ${date}`}>
      <MotiView from={{ opacity: 0, translateY: -8 }} animate={{ opacity: 1, translateY: 0 }} transition={timing({ duration: motion.base })}>
        <Text style={styles.date}>{date}</Text>
      </MotiView>
      <MotiView from={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} transition={spring({ damping: 18, delay: 80 })}>
        <Text style={[styles.time, small && { fontSize: 44, letterSpacing: -1 }]}>{time}</Text>
      </MotiView>
    </View>
  );
}

function Card({ delay, children }: { delay: number; children: React.ReactNode }) {
  return (
    <MotiView
      from={{ opacity: 0, translateY: 18, scale: 0.96 }}
      animate={{ opacity: 1, translateY: 0, scale: 1 }}
      transition={spring({ damping: 18, delay })}
      style={styles.cardWrap}
    >
      <Glass style={styles.card} radius={26}>
        <View style={styles.cardInner}>{children}</View>
      </Glass>
    </MotiView>
  );
}

export function DayWidget() {
  const { glass } = useSettings();
  const now = useNow();
  return (
    <Card delay={180}>
      <Text style={[styles.cardTitle, { color: glass.muted }]}>{now.toLocaleDateString('pt-BR', { month: 'short' }).toUpperCase()}</Text>
      <Text style={[styles.big, { color: glass.text }]}>{now.getDate()}</Text>
      <Text style={[styles.cardSub, { color: glass.muted }]}>{now.toLocaleDateString('pt-BR', { weekday: 'long' })}</Text>
    </Card>
  );
}

export function ProgressWidget() {
  const { glass, settings } = useSettings();
  const now = useNow();
  const pct = Math.round(((now.getHours() * 60 + now.getMinutes()) / 1440) * 100);
  return (
    <Card delay={260}>
      <Text style={[styles.cardTitle, { color: glass.muted }]}>DIA</Text>
      <Text style={[styles.big, { color: glass.text }]}>{pct}%</Text>
      <View style={[styles.track, { backgroundColor: glass.border }]}>
        <MotiView from={{ width: '0%' }} animate={{ width: `${pct}%` }} transition={timing({ duration: motion.slow, delay: 400 })} style={[styles.fill, { backgroundColor: settings.accent }]} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  clock: { alignItems: 'center', paddingTop: 26, paddingBottom: 18 },
  date: { color: 'rgba(255,255,255,0.85)', fontSize: 16, fontWeight: '500', textTransform: 'capitalize' },
  time: { color: '#fff', fontSize: 84, fontWeight: '700', letterSpacing: -3, marginTop: -4, textShadowColor: 'rgba(0,0,0,0.25)', textShadowRadius: 12 },
  cardWrap: { flex: 1 },
  card: { aspectRatio: 1 },
  cardInner: { flex: 1, padding: 16, justifyContent: 'space-between' },
  cardTitle: { fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  big: { fontSize: 44, fontWeight: '700', letterSpacing: -1 },
  cardSub: { fontSize: 13, textTransform: 'capitalize' },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
});
