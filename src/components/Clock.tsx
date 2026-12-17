import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSettings } from '../hooks/useSettings';

export function Clock() {
  const { theme } = useSettings();
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000 * 15);
    return () => clearInterval(id);
  }, []);

  const time = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const date = now.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <View style={styles.wrap}>
      <Text style={[styles.time, { color: theme.text }]}>{time}</Text>
      <Text style={[styles.date, { color: theme.textMuted }]}>{date}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', paddingTop: 48, paddingBottom: 24 },
  time: { fontSize: 72, fontWeight: '200', letterSpacing: -2 },
  date: { fontSize: 16, textTransform: 'capitalize', marginTop: 4 },
});
