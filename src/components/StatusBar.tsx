import * as Battery from 'expo-battery';
import * as Network from 'expo-network';
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSettings } from '../hooks/useSettings';
import { TOP_INSET } from '../layout';

function Signal({ on }: { on: boolean }) {
  return (
    <View style={styles.signal}>
      {[5, 8, 11, 14].map((h) => (
        <View key={h} style={[styles.bar, { height: h, opacity: on ? 1 : 0.3 }]} />
      ))}
    </View>
  );
}

function BatteryIcon({ level, charging }: { level: number; charging: boolean }) {
  const pct = Math.max(0, Math.min(1, level));
  const color = charging ? '#4CD964' : pct <= 0.2 ? '#FF453A' : '#fff';
  return (
    <View style={styles.batRow}>
      <View style={styles.batBody}>
        <View style={[styles.batFill, { width: `${pct * 100}%`, backgroundColor: color }]} />
      </View>
      <View style={styles.batCap} />
    </View>
  );
}

/** Barra de status própria: hora, rede e bateria (a do sistema fica escondida). */
export function CoraStatusBar() {
  const { settings } = useSettings();
  const [now, setNow] = useState(new Date());
  const level = Battery.useBatteryLevel();
  const state = Battery.useBatteryState();
  const net = Network.useNetworkState();

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 10000);
    return () => clearInterval(id);
  }, []);

  const time = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hour12: !settings.status24h });
  const wifi = net.type === Network.NetworkStateType.WIFI;
  const cell = net.type === Network.NetworkStateType.CELLULAR;
  const charging = state === Battery.BatteryState.CHARGING;
  const known = level >= 0;

  return (
    <View style={[styles.root, { paddingTop: TOP_INSET - 18 }]} pointerEvents="none">
      <Text style={styles.time}>{time}</Text>
      <View style={styles.right}>
        {wifi && <Text style={styles.net}>Wi-Fi</Text>}
        <Signal on={cell || wifi} />
        {known && settings.showBatteryPct && <Text style={styles.pct}>{Math.round(level * 100)}%</Text>}
        {known && <BatteryIcon level={level} charging={charging} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute', top: 0, left: 0, right: 0, zIndex: 5,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 24, height: TOP_INSET + 6,
  },
  time: { color: '#fff', fontSize: 15, fontWeight: '700', textShadowColor: 'rgba(0,0,0,0.35)', textShadowRadius: 4 },
  right: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  net: { color: '#fff', fontSize: 12, fontWeight: '600' },
  pct: { color: '#fff', fontSize: 12, fontWeight: '600' },
  signal: { flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 14 },
  bar: { width: 3, borderRadius: 1, backgroundColor: '#fff' },
  batRow: { flexDirection: 'row', alignItems: 'center' },
  batBody: { width: 24, height: 12, borderRadius: 4, borderWidth: 1, borderColor: 'rgba(255,255,255,0.7)', padding: 1.5, justifyContent: 'center' },
  batFill: { height: '100%', borderRadius: 2 },
  batCap: { width: 2, height: 5, marginLeft: 1, borderRadius: 1, backgroundColor: 'rgba(255,255,255,0.7)' },
});
