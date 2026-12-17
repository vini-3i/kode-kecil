import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSettings } from '../hooks/useSettings';
import { Glass } from './Glass';

function useNow() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export function ClockWidget() {
  const { settings } = useSettings();
  const now = useNow();
  const date = now.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  const time = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hour12: !settings.status24h });
  const small = settings.clockStyle === 'compacto';
  return (
    <View style={[styles.clock, small && { paddingTop: 12, paddingBottom: 10 }]}>
      <Text style={styles.date}>{date}</Text>
      <Text style={[styles.time, small && { fontSize: 44, letterSpacing: -1 }]}>{time}</Text>
    </View>
  );
}

export function DayWidget() {
  const { glass } = useSettings();
  const now = useNow();
  return (
    <Glass style={styles.card} radius={26}>
      <View style={styles.cardInner}>
        <Text style={[styles.cardTitle, { color: glass.muted }]}>
          {now.toLocaleDateString('pt-BR', { month: 'short' }).toUpperCase()}
        </Text>
        <Text style={[styles.big, { color: glass.text }]}>{now.getDate()}</Text>
        <Text style={[styles.cardSub, { color: glass.muted }]}>
          {now.toLocaleDateString('pt-BR', { weekday: 'long' })}
        </Text>
      </View>
    </Glass>
  );
}

export function ProgressWidget() {
  const { glass, settings } = useSettings();
  const now = useNow();
  const pct = Math.round(((now.getHours() * 60 + now.getMinutes()) / 1440) * 100);
  return (
    <Glass style={styles.card} radius={26}>
      <View style={styles.cardInner}>
        <Text style={[styles.cardTitle, { color: glass.muted }]}>DIA</Text>
        <Text style={[styles.big, { color: glass.text }]}>{pct}%</Text>
        <View style={[styles.track, { backgroundColor: glass.border }]}>
          <View style={[styles.fill, { width: `${pct}%`, backgroundColor: settings.accent }]} />
        </View>
      </View>
    </Glass>
  );
}

const styles = StyleSheet.create({
  clock: { alignItems: 'center', paddingTop: 26, paddingBottom: 18 },
  date: { color: 'rgba(255,255,255,0.8)', fontSize: 16, fontWeight: '500', textTransform: 'capitalize' },
  time: { color: '#fff', fontSize: 84, fontWeight: '700', letterSpacing: -3, marginTop: -4, textShadowColor: 'rgba(0,0,0,0.25)', textShadowRadius: 12 },
  card: { flex: 1, aspectRatio: 1 },
  cardInner: { flex: 1, padding: 16, justifyContent: 'space-between' },
  cardTitle: { fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  big: { fontSize: 44, fontWeight: '700', letterSpacing: -1 },
  cardSub: { fontSize: 13, textTransform: 'capitalize' },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
});
