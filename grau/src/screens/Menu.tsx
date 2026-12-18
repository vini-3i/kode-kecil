import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BIKE_COLORS } from '../game/scene';
import { Saved } from '../storage';

export function Menu({ saved, onPlay, onColor }: { saved: Saved; onPlay: () => void; onColor: (i: number) => void }) {
  return (
    <View style={s.root}>
      <View style={s.left}>
        <Text style={s.kicker}>EMPINE • DESVIE • SOBREVIVA</Text>
        <Text style={s.title}>GRAU RUSH</Text>
        <Text style={s.sub}>Mantenha a moto no ar na zona verde, passe rente dos carros e acumule o multiplicador.</Text>
        <Pressable style={s.play} onPress={onPlay} android_ripple={{ color: '#ffffff55' }}>
          <Text style={s.playTxt}>JOGAR</Text>
        </Pressable>
      </View>
      <View style={s.right}>
        <Text style={s.label}>RECORDE</Text>
        <Text style={s.best}>{Math.floor(saved.best).toLocaleString('pt-BR')}</Text>
        <Text style={s.small}>Maior grau: {saved.bestWheelie.toFixed(1)} s</Text>
        <Text style={[s.label, { marginTop: 18 }]}>COR DA MOTO</Text>
        <View style={s.row}>
          {BIKE_COLORS.map((c, i) => (
            <Pressable
              key={c.name}
              onPress={() => onColor(i)}
              style={[s.dot, { backgroundColor: '#' + c.hex.toString(16).padStart(6, '0') }, saved.color === i && s.dotOn]}
            />
          ))}
        </View>
        <Text style={s.help}>Esquerda: ◀ ▶ trocar de faixa • Direita: ACELERAR / FREAR</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { ...(StyleSheet.absoluteFill as object), flexDirection: 'row', backgroundColor: '#0b1220cc', padding: 28, alignItems: 'center' },
  left: { flex: 1.3, paddingRight: 24 },
  right: { flex: 1, alignItems: 'flex-start' },
  kicker: { color: '#facc15', fontSize: 12, fontWeight: '800', letterSpacing: 3 },
  title: { color: '#fff', fontSize: 54, fontWeight: '900', letterSpacing: 2 },
  sub: { color: '#cbd5e1', fontSize: 14, marginVertical: 10, maxWidth: 380 },
  play: { backgroundColor: '#e63946', paddingVertical: 14, paddingHorizontal: 48, borderRadius: 14, alignSelf: 'flex-start', marginTop: 6 },
  playTxt: { color: '#fff', fontSize: 22, fontWeight: '900', letterSpacing: 3 },
  label: { color: '#94a3b8', fontSize: 11, fontWeight: '800', letterSpacing: 2 },
  best: { color: '#fff', fontSize: 40, fontWeight: '900' },
  small: { color: '#94a3b8', fontSize: 12 },
  row: { flexDirection: 'row', gap: 10, marginTop: 8 },
  dot: { width: 34, height: 34, borderRadius: 17, borderWidth: 3, borderColor: 'transparent' },
  dotOn: { borderColor: '#fff' },
  help: { color: '#64748b', fontSize: 11, marginTop: 18 },
});
