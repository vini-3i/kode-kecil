import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BIKE_COLORS } from '../game/scene';
import { BIKES } from '../game/physics';
import { Saved } from '../storage';
import { Trace } from '../trace';

const STATS: [number, number, number][] = [
  [0.6, 0.6, 0.6],
  [0.4, 0.5, 0.92],
  [0.95, 0.95, 0.35],
  [0.7, 0.45, 0.5],
];

function Bar({ label, v, color }: { label: string; v: number; color: string }) {
  return (
    <View style={s.barRow}>
      <Text style={s.barLbl}>{label}</Text>
      <View style={s.barBg}>
        <View style={[s.barFill, { width: `${Math.round(v * 100)}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

export function Menu({ saved, onPlay, onColor, onBike, last }: { last: Trace | null; saved: Saved; onPlay: () => void; onColor: (i: number) => void; onBike: (i: number) => void }) {
  const hex = '#' + BIKE_COLORS[saved.color].hex.toString(16).padStart(6, '0');
  return (
    <View style={s.root}>
      <View style={s.left}>
        <Text style={s.kicker}>EMPINE • DESVIE • SOBREVIVA</Text>
        <Text style={s.title}>GRAU RUSH</Text>
        <Text style={s.sub}>Segure o grau na zona verde, passe rente dos carros e acumule o multiplicador. A cidade vira noite com a distância.</Text>
        <Pressable style={s.play} onPress={onPlay} android_ripple={{ color: '#ffffff55' }}>
          <Text style={s.playTxt}>JOGAR</Text>
        </Pressable>
        {last && !last.ok && last.stage !== '' && (
          <Text style={s.warn}>
            Da última vez o 3D fechou na etapa "{last.stage}". Toque em JOGAR: vou tentar um modo gráfico mais simples (nível {Math.min(2, last.mode + 1)}).
          </Text>
        )}
        {last?.gpu ? <Text style={s.gpu}>GPU: {last.gpu} • modo {last.mode}</Text> : null}
        <Text style={s.label}>RECORDE</Text>
        <Text style={s.best}>{Math.floor(saved.best).toLocaleString('pt-BR')}</Text>
        <Text style={s.small}>Maior grau: {saved.bestWheelie.toFixed(1)} s</Text>
        <Text style={[s.label, { marginTop: 10 }]}>COR</Text>
        <View style={s.row}>
          {BIKE_COLORS.map((c, i) => (
            <Pressable
              key={c.name}
              onPress={() => onColor(i)}
              style={[s.dot, { backgroundColor: '#' + c.hex.toString(16).padStart(6, '0') }, saved.color === i && s.dotOn]}
            />
          ))}
        </View>
      </View>
      <View style={s.right}>
        <Text style={s.label}>GARAGEM</Text>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingVertical: 4 }}>
          {BIKES.map((b, i) => {
            const locked = saved.best < b.unlock;
            const on = saved.bike === i;
            return (
              <Pressable
                key={b.name}
                disabled={locked}
                onPress={() => onBike(i)}
                style={[s.card, on && { borderColor: hex }, locked && { opacity: 0.45 }]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={s.cardName}>{b.name}</Text>
                  <Text style={s.cardTag}>{locked ? `🔒 recorde ${b.unlock.toLocaleString('pt-BR')}` : b.tag}</Text>
                </View>
                <View style={{ width: 130 }}>
                  <Bar label="VEL" v={STATS[i][0]} color="#38bdf8" />
                  <Bar label="ACEL" v={STATS[i][1]} color="#facc15" />
                  <Bar label="GRAU" v={STATS[i][2]} color="#4ade80" />
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
        <Text style={s.help}>◀ ▶ faixa • meio: NITRO • ACELERA / FREIA</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { ...(StyleSheet.absoluteFill as object), flexDirection: 'row', backgroundColor: '#0b1220', padding: 24, paddingHorizontal: 36 },
  left: { flex: 1.1, paddingRight: 20, justifyContent: 'center' },
  right: { flex: 1 },
  kicker: { color: '#facc15', fontSize: 11, fontWeight: '800', letterSpacing: 3 },
  title: { color: '#fff', fontSize: 48, fontWeight: '900', letterSpacing: 2 },
  sub: { color: '#cbd5e1', fontSize: 13, marginVertical: 8, maxWidth: 360 },
  play: { backgroundColor: '#e63946', paddingVertical: 12, paddingHorizontal: 44, borderRadius: 14, alignSelf: 'flex-start', marginVertical: 8 },
  playTxt: { color: '#fff', fontSize: 22, fontWeight: '900', letterSpacing: 3 },
  label: { color: '#94a3b8', fontSize: 11, fontWeight: '800', letterSpacing: 2 },
  best: { color: '#fff', fontSize: 34, fontWeight: '900' },
  small: { color: '#94a3b8', fontSize: 12 },
  row: { flexDirection: 'row', gap: 10, marginTop: 6 },
  dot: { width: 30, height: 30, borderRadius: 15, borderWidth: 3, borderColor: 'transparent' },
  dotOn: { borderColor: '#fff' },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#162033', borderRadius: 12, padding: 10, marginBottom: 8, borderWidth: 2, borderColor: 'transparent' },
  cardName: { color: '#fff', fontSize: 15, fontWeight: '900' },
  cardTag: { color: '#94a3b8', fontSize: 11 },
  barRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 1.5 },
  barLbl: { color: '#94a3b8', fontSize: 9, width: 32, fontWeight: '800' },
  barBg: { flex: 1, height: 5, borderRadius: 3, backgroundColor: '#0b1220' },
  barFill: { height: 5, borderRadius: 3 },
  warn: { color: '#fca5a5', fontSize: 11, maxWidth: 380, marginBottom: 4 },
  gpu: { color: '#475569', fontSize: 9, maxWidth: 380 },
  help: { color: '#64748b', fontSize: 11, marginTop: 4 },
});
