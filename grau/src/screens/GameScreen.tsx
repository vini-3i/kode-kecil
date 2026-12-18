import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GestureResponderEvent, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { GLView, ExpoWebGLRenderingContext } from 'expo-gl';
import * as Haptics from 'expo-haptics';
import { createGame, step, GameState, Input, FLIP_ANGLE, ZONE_MIN, ZONE_MAX } from '../game/physics';
import { createWorld, BIKE_COLORS, World } from '../game/scene';
import { createRenderer } from '../game/renderer';

type Hud = { score: number; speed: number; angle: number; mult: number; zone: boolean; wheelie: number; popup: string; over: boolean; reason: string };

const HUD0: Hud = { score: 0, speed: 0, angle: 0, mult: 1, zone: false, wheelie: 0, popup: '', over: false, reason: '' };

export function GameScreen({ colorIdx, onExit, onFinish }: {
  colorIdx: number;
  onExit: () => void;
  onFinish: (score: number, wheelie: number) => void;
}) {
  const { width } = useWindowDimensions();
  const [hud, setHud] = useState<Hud>(HUD0);
  const [run, setRun] = useState(0);
  const input = useRef<Input>({ gas: false, brake: false, steer: 0 });
  const alive = useRef(true);
  const stateRef = useRef<GameState>(createGame(1));
  const worldRef = useRef<World | null>(null);
  const popupUntil = useRef(0);
  const popupTxt = useRef('');
  const finished = useRef(false);

  useEffect(() => () => { alive.current = false; }, []);

  const onContext = useCallback(async (gl: ExpoWebGLRenderingContext) => {
    const { renderer, width: w, height: h } = createRenderer(gl);
    const world = createWorld(BIKE_COLORS[colorIdx].hex, w / h);
    worldRef.current = world;
    let s = createGame((Date.now() & 0xffff) + 1);
    stateRef.current = s;
    finished.current = false;
    world.reset(s);
    let last = Date.now();
    let hudT = 0;
    const loop = () => {
      if (!alive.current) return;
      const now = Date.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (stateRef.current !== s) { s = stateRef.current; world.reset(s); finished.current = false; }
      const wasRun = s.status === 'run';
      step(s, input.current, dt);
      input.current.steer = 0; // troca de faixa é um toque único
      for (const e of s.events) {
        if (e === 'rente') { popupTxt.current = 'RENTE! +' + 120 * s.mult; popupUntil.current = now + 900; Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); }
        else if (e === 'combo') { popupTxt.current = 'COMBO x' + s.mult; popupUntil.current = now + 900; }
        else { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {}); }
      }
      s.events.length = 0;
      world.update(s, dt);
      renderer.render(world.scene, world.camera);
      gl.endFrameEXP();
      hudT += dt;
      const over = s.status === 'crashed' && s.crashT > 1.1;
      if (hudT > 0.1 || (wasRun && s.status === 'crashed') || over) {
        hudT = 0;
        setHud({
          score: Math.floor(s.score), speed: Math.round(s.speed * 3.6), angle: s.angle, mult: s.mult, zone: s.zone,
          wheelie: s.wheelieTime, popup: now < popupUntil.current ? popupTxt.current : '', over, reason: s.reason ?? '',
        });
      }
      if (over && !finished.current) { finished.current = true; onFinish(s.score, s.bestWheelie); }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const retry = () => {
    stateRef.current = createGame((Date.now() & 0xffff) + 1);
    setHud(HUD0);
    setRun((r) => r + 1);
  };

  // multitoque: recalcula acelerar/frear a cada evento; trocar de faixa só no toque novo
  const handle = (e: GestureResponderEvent, started: boolean) => {
    let gas = false, brake = false;
    for (const t of e.nativeEvent.touches) {
      const f = t.pageX / width;
      if (f >= 0.6 && f < 0.85) gas = true;
      else if (f >= 0.85) brake = true;
    }
    input.current.gas = gas;
    input.current.brake = brake;
    if (started) {
      for (const t of e.nativeEvent.changedTouches) {
        const f = t.pageX / width;
        if (f < 0.2) input.current.steer = -1;
        else if (f < 0.4) input.current.steer = 1;
      }
    }
  };

  const zoneLo = ZONE_MIN / FLIP_ANGLE, zoneHi = ZONE_MAX / FLIP_ANGLE;
  const pct = Math.max(0, Math.min(1, hud.angle / FLIP_ANGLE));

  return (
    <View
      style={s.root}
      onStartShouldSetResponder={() => true}
      onTouchStart={(e) => handle(e, true)}
      onTouchMove={(e) => handle(e, false)}
      onTouchEnd={(e) => handle(e, false)}
      onTouchCancel={(e) => handle(e, false)}
    >
      <GLView key={run} style={StyleSheet.absoluteFill} onContextCreate={onContext} />

      <View style={s.top} pointerEvents="none">
        <Text style={s.score}>{hud.score.toLocaleString('pt-BR')}</Text>
        <Text style={s.meta}>{hud.speed} km/h  •  x{hud.mult}  •  grau {hud.wheelie.toFixed(1)}s</Text>
      </View>

      <View style={s.gauge} pointerEvents="none">
        <View style={[s.zone, { bottom: `${zoneLo * 100}%`, height: `${(zoneHi - zoneLo) * 100}%` }]} />
        <View style={[s.needle, { bottom: `${pct * 100}%`, backgroundColor: hud.zone ? '#22c55e' : pct > zoneHi ? '#ef4444' : '#fff' }]} />
      </View>

      {hud.popup !== '' && <Text style={s.popup} pointerEvents="none">{hud.popup}</Text>}

      <View style={s.hints} pointerEvents="none">
        <Text style={s.hint}>◀  ▶</Text>
        <Text style={[s.hint, { marginLeft: 'auto' }]}>ACELERA</Text>
        <Text style={[s.hint, { marginLeft: 28 }]}>FREIA</Text>
      </View>

      {hud.over && (
        <View style={s.over}>
          <Text style={s.overTitle}>{hud.reason === 'cambalhota' ? 'CAMBALHOTA!' : 'BATEU!'}</Text>
          <Text style={s.overScore}>{hud.score.toLocaleString('pt-BR')} pontos</Text>
          <View style={{ flexDirection: 'row', gap: 12, marginTop: 14 }}>
            <Text style={[s.btn, { backgroundColor: '#e63946' }]} onPress={retry}>DE NOVO</Text>
            <Text style={[s.btn, { backgroundColor: '#334155' }]} onPress={onExit}>MENU</Text>
          </View>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  top: { position: 'absolute', top: 10, left: 0, right: 0, alignItems: 'center' },
  score: { color: '#fff', fontSize: 34, fontWeight: '900', textShadowColor: '#000a', textShadowRadius: 6 },
  meta: { color: '#fff', fontSize: 13, fontWeight: '700', textShadowColor: '#000a', textShadowRadius: 4 },
  gauge: { position: 'absolute', left: 14, top: 20, bottom: 20, width: 14, borderRadius: 7, backgroundColor: '#0008' },
  zone: { position: 'absolute', left: 0, right: 0, backgroundColor: '#22c55e88', borderRadius: 7 },
  needle: { position: 'absolute', left: -4, right: -4, height: 6, borderRadius: 3 },
  popup: { position: 'absolute', top: '30%', alignSelf: 'center', color: '#facc15', fontSize: 30, fontWeight: '900', textShadowColor: '#000', textShadowRadius: 6 },
  hints: { position: 'absolute', left: 50, right: 20, bottom: 8, flexDirection: 'row' },
  hint: { color: '#ffffff88', fontSize: 12, fontWeight: '800', letterSpacing: 2 },
  over: { ...(StyleSheet.absoluteFill as object), backgroundColor: '#000a', alignItems: 'center', justifyContent: 'center' },
  overTitle: { color: '#fff', fontSize: 44, fontWeight: '900' },
  overScore: { color: '#facc15', fontSize: 22, fontWeight: '800' },
  btn: { color: '#fff', fontSize: 18, fontWeight: '900', paddingVertical: 12, paddingHorizontal: 30, borderRadius: 12, overflow: 'hidden' },
});
