import React, { useContext, useEffect, useRef } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import { InstalledApp } from '../../modules/cora-launcher';
import { BadgeContext } from '../hooks/useBadges';
import { useSettings } from '../hooks/useSettings';
import { thud } from '../haptics';
import { motion } from '../theme/tokens';
import { Icon, IconName } from './Icon';
import { Reveal } from './Reveal';
import { Text } from './Text';

/** Posição do ícone na janela (usada pela animação de abertura do app). */
export type Rect = { x: number; y: number; w: number; h: number; radius: number };

type Props = {
  app: InstalledApp;
  size?: number;
  showLabel?: boolean;
  /** posição na grade: define o atraso da animação de entrada (efeito cascata) */
  index?: number;
  /** ocupa a célula da grade (padrão); false para uso em listas */
  fill?: boolean;
  /** modo de edição: o ícone treme e mostra o botão de remover */
  editing?: boolean;
  onRemove?: (app: InstalledApp) => void;
  onPress: (app: InstalledApp, rect?: Rect) => void;
  onLongPress?: (app: InstalledApp) => void;
};

const PALETTE = ['#FF6B6B', '#FFA94D', '#FFD43B', '#51CF66', '#22B8CF', '#4C6EF5', '#9775FA', '#F06595'];
const colorFor = (s: string) => PALETTE[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % PALETTE.length];
const RADIUS = { squircle: 0.225, circle: 0.5, square: 0.08 };

export function AppIcon({ app, size = 60, showLabel = true, index = 0, fill = true, editing = false, onRemove, onPress, onLongPress }: Props) {
  const { settings } = useSettings();
  const badge = useContext(BadgeContext)[app.packageName] ?? 0;
  const box = useRef<React.ComponentRef<typeof View>>(null);
  const scale = useSharedValue(1);
  const rot = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }, { rotate: `${rot.value}deg` }] }));
  const radius = size * RADIUS[settings.iconShape];
  const animate = settings.animations !== 'none';

  // Tremor do modo de edição (cada ícone começa num ponto diferente para parecer natural).
  useEffect(() => {
    if (editing && animate) {
      const amp = 1.6;
      rot.value = withRepeat(
        withSequence(withTiming(-amp, { duration: 110 + (index % 3) * 15 }), withTiming(amp, { duration: 130 + (index % 4) * 12 })),
        -1,
        true
      );
    } else {
      cancelAnimation(rot);
      rot.value = withTiming(0, { duration: 120 });
    }
  }, [editing, animate, index, rot]);

  const tinted = settings.iconStyle === 'tinted';

  return (
    <Reveal scale delay={Math.min(index, 12) * motion.stagger} style={fill ? styles.wrap : undefined}>
      <Pressable
        style={styles.press}
        onPressIn={() => animate && (scale.value = withSpring(0.88, { damping: 14, stiffness: 320 }))}
        onPressOut={() => animate && (scale.value = withSpring(1, { damping: 12, stiffness: 260 }))}
        onPress={() => {
          if (editing) return;
          const r = size * RADIUS[settings.iconShape];
          const m = box.current;
          if (m && typeof m.measureInWindow === 'function') m.measureInWindow((x, y, w, h) => onPress(app, w > 0 ? { x, y, w, h, radius: r } : undefined));
          else onPress(app);
        }}
        onLongPress={() => {
          if (editing) return;
          thud();
          onLongPress?.(app);
        }}
        accessibilityRole="button"
        accessibilityLabel={app.label}
        accessibilityHint={editing ? 'Modo de edição' : undefined}
      >
        <Animated.View style={[styles.shadow, { borderRadius: radius }, style]}>
          <View ref={box} collapsable={false}>
          {app.icon ? (
            <View>
              <Image source={{ uri: `data:image/png;base64,${app.icon}` }} style={{ width: size, height: size, borderRadius: radius }} />
              {tinted && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, backgroundColor: settings.accent, opacity: 0.38 }]} />}
            </View>
          ) : (
            <View style={{ width: size, height: size, borderRadius: radius, backgroundColor: app.glyph || tinted ? settings.accent : colorFor(app.label), alignItems: 'center', justifyContent: 'center' }}>
              {app.glyph ? (
                <Icon name={app.glyph as IconName} size={size * 0.42} />
              ) : (
                <Text style={{ color: '#fff', fontSize: size * 0.44, fontWeight: '700' }}>{app.label.charAt(0)}</Text>
              )}
            </View>
          )}
          {/* brilho sutil no topo do ícone */}
          {settings.showBadges && badge > 0 && !editing && (
            <View pointerEvents="none" style={styles.badge} accessibilityLabel={`${badge} notificações`}>
              <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>{badge > 99 ? '99+' : badge}</Text>
            </View>
          )}
          <View pointerEvents="none" style={[styles.sheen, { borderTopLeftRadius: radius, borderTopRightRadius: radius }]} />
          </View>
        </Animated.View>
        {editing && onRemove && (
          <Pressable
            onPress={() => onRemove(app)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={`Remover ${app.label} da tela inicial`}
            style={[styles.remove, { left: (size > 50 ? 6 : 2) }]}
          >
            <Icon name="minus" size={11} color="#fff" />
          </Pressable>
        )}
        {showLabel && settings.showLabels && (
          <Text numberOfLines={1} style={styles.label}>
            {app.label}
          </Text>
        )}
      </Pressable>
    </Reveal>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1 },
  press: { alignItems: 'center', paddingVertical: 8, minHeight: 44 },
  shadow: { shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 6 },
  sheen: { position: 'absolute', top: 0, left: 0, right: 0, height: '45%', backgroundColor: 'rgba(255,255,255,0.06)' },
  badge: { position: 'absolute', top: -5, right: -6, minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, backgroundColor: '#FF3B30', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: 'rgba(0,0,0,0.35)' },
  remove: { position: 'absolute', top: 2, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(60,60,70,0.95)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)', alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  label: { color: '#fff', fontSize: 11.5, fontWeight: '500', marginTop: 6, maxWidth: 78, textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } },
});
