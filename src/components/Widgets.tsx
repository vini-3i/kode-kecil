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

/** Relógio grande e discreto, no topo da tela inicial. */
export function ClockWidget() {
  const now = useNow();
  const date = now.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  const time = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return (
    <View style={styles.clock}>
      <Text style={styles.date}>{date}</Text>
      <Text style={styles.time}>{time}</Text>
    </View>
  );
}

/** Cartão de dia do mês e progresso do dia (sem depender de internet). */
export function DayWidget() {
  const { glass } = useSettings();
  const now = useNow();
  const minutes = now.getHours() * 60 + now.getMinutes();
  const pct = Math.round((minutes / 1440) * 100);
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
  const { glass, wallpaper } = useSettings();
  const now = useNow();
  const pct = Math.round(((now.getHours() * 60 + now.getMinutes()) / 1440) * 100);
  return (
    <Glass style={styles.card} radius={26}>
      <View style={styles.cardInner}>
        <Text style={[styles.cardTitle, { color: glass.muted }]}>DIA</Text>
        <Text style={[styles.big, { color: glass.text }]}>{pct}%</Text>
        <View style={[styles.track, { backgroundColor: glass.border }]}>
          <View style={[styles.fill, { width: `${pct}%`, backgroundColor: wallpaper.blobs[0]?.color ?? '#fff' }]} />
        </View>
      </View>
    </Glass>
  );
}

const styles = StyleSheet.create({
  clock: { alignItems: 'center', paddingTop: 36, paddingBottom: 18 },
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
