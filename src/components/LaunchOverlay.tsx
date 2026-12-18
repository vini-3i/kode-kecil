import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Image, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { InstalledApp } from '../../modules/cora-launcher';
import { Rect } from './AppIcon';
import { Icon, IconName } from './Icon';
import { Text } from './Text';

/**
 * Animação de abertura: o ícone cresce até ocupar a tela inteira (a "janela" do app) e
 * some quando o app aparece; ao voltar para o Cora, a janela encolhe de volta.
 * Devolve `play(app, rect, abrir)` e o elemento a desenhar por cima de tudo.
 */
export function useLaunchOverlay() {
  const { width, height } = useWindowDimensions();
  const [app, setApp] = useState<InstalledApp | null>(null);
  const away = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const rx = useSharedValue(0);
  const ry = useSharedValue(0);
  const rw = useSharedValue(60);
  const rh = useSharedValue(60);
  const rr = useSharedValue(14);
  const p = useSharedValue(0); // 0 = ícone, 1 = tela cheia
  const o = useSharedValue(0); // opacidade geral

  const later = (fn: () => void, ms: number) => {
    timers.current.push(setTimeout(fn, ms));
  };
  const clear = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  const hide = useCallback(() => {
    clear();
    p.value = withTiming(0, { duration: 280 });
    o.value = withTiming(0, { duration: 300 });
    later(() => setApp(null), 340);
  }, [o, p]);

  const play = useCallback(
    (a: InstalledApp, rect: Rect | undefined, launch: () => void) => {
      clear();
      const r = rect ?? { x: width / 2 - 30, y: height / 2 - 30, w: 60, h: 60, radius: 14 };
      rx.value = r.x;
      ry.value = r.y;
      rw.value = r.w;
      rh.value = r.h;
      rr.value = r.radius;
      p.value = 0;
      o.value = 1;
      away.current = false;
      setApp(a);
      p.value = withSpring(1, { damping: 20, stiffness: 170, mass: 0.9 });
      later(launch, 170); // o app abre quando a animação já está bem avançada
      later(hide, 4000); // se o app não abrir, a janela não fica presa
    },
    [height, hide, o, p, rh, rr, rw, rx, ry, width]
  );

  // quando o Cora sai de cena (o app abriu) marca; ao voltar, fecha a janela
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (!app) return;
      if (s !== 'active') away.current = true;
      else if (away.current) hide();
    });
    return () => sub.remove();
  }, [app, hide]);

  const box = useAnimatedStyle(() => ({
    left: rx.value * (1 - p.value),
    top: ry.value * (1 - p.value),
    width: rw.value + (width - rw.value) * p.value,
    height: rh.value + (height - rh.value) * p.value,
    borderRadius: rr.value * (1 - p.value),
    opacity: o.value,
  }));
  const bg = useAnimatedStyle(() => ({ opacity: Math.min(1, p.value * 1.6) }));
  const iconBox = useAnimatedStyle(() => ({
    width: rw.value + (96 - rw.value) * p.value,
    height: rh.value + (96 - rh.value) * p.value,
    borderRadius: rr.value + (22 - rr.value) * p.value,
    opacity: 1 - Math.max(0, p.value - 0.55) * 0.9,
  }));

  const node = app ? (
    <Animated.View pointerEvents="none" style={[styles.box, box]}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#0E0E16' }, bg]} />
      <View style={styles.center}>
        <Animated.View style={[styles.icon, iconBox]}>
          {app.icon ? (
            <Image source={{ uri: `data:image/png;base64,${app.icon}` }} style={StyleSheet.absoluteFill} />
          ) : app.glyph ? (
            <Icon name={app.glyph as IconName} size={40} />
          ) : (
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 40 }}>{app.label.charAt(0)}</Text>
          )}
        </Animated.View>
      </View>
    </Animated.View>
  ) : null;

  return { play, node };
}

const styles = StyleSheet.create({
  box: { position: 'absolute', overflow: 'hidden', zIndex: 50 },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  icon: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: '#444' },
});
