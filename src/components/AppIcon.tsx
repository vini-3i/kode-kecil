import { MotiView } from 'moti';
import React from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { InstalledApp } from '../../modules/cora-launcher';
import { useSettings } from '../hooks/useSettings';
import { thud } from '../haptics';
import { motion, spring } from '../theme/tokens';
import { Icon, IconName } from './Icon';
import { Text } from './Text';

type Props = {
  app: InstalledApp;
  size?: number;
  showLabel?: boolean;
  /** posição na grade: define o atraso da animação de entrada (efeito cascata) */
  index?: number;
  /** ocupa a célula da grade (padrão); false para uso em listas */
  fill?: boolean;
  onPress: (app: InstalledApp) => void;
  onLongPress?: (app: InstalledApp) => void;
};

const PALETTE = ['#FF6B6B', '#FFA94D', '#FFD43B', '#51CF66', '#22B8CF', '#4C6EF5', '#9775FA', '#F06595'];
const colorFor = (s: string) => PALETTE[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % PALETTE.length];
const RADIUS = { squircle: 0.225, circle: 0.5, square: 0.08 };

export function AppIcon({ app, size = 60, showLabel = true, index = 0, fill = true, onPress, onLongPress }: Props) {
  const { settings } = useSettings();
  const scale = useSharedValue(1);
  const press = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const radius = size * RADIUS[settings.iconShape];

  return (
    <MotiView
      from={{ opacity: 0, scale: 0.7, translateY: 14 }}
      animate={{ opacity: 1, scale: 1, translateY: 0 }}
      transition={spring({ damping: 17, stiffness: 180, delay: Math.min(index, 12) * motion.stagger })}
      style={fill ? styles.wrap : undefined}
    >
      <Pressable
        style={styles.press}
        onPressIn={() => (scale.value = withSpring(0.88, { damping: 14, stiffness: 320 }))}
        onPressOut={() => (scale.value = withSpring(1, { damping: 12, stiffness: 260 }))}
        onPress={() => onPress(app)}
        onLongPress={() => {
          thud();
          onLongPress?.(app);
        }}
        accessibilityRole="button"
        accessibilityLabel={app.label}
      >
        <Animated.View style={[styles.shadow, { borderRadius: radius }, press]}>
          {app.icon ? (
            <Image source={{ uri: `data:image/png;base64,${app.icon}` }} style={{ width: size, height: size, borderRadius: radius }} />
          ) : (
            <View style={{ width: size, height: size, borderRadius: radius, backgroundColor: app.glyph ? settings.accent : colorFor(app.label), alignItems: 'center', justifyContent: 'center' }}>
              {app.glyph ? (
                <Icon name={app.glyph as IconName} size={size * 0.42} />
              ) : (
                <Text style={{ color: '#fff', fontSize: size * 0.44, fontWeight: '700' }}>{app.label.charAt(0)}</Text>
              )}
            </View>
          )}
        </Animated.View>
        {showLabel && settings.showLabels && (
          <Text numberOfLines={1} style={styles.label}>
            {app.label}
          </Text>
        )}
      </Pressable>
    </MotiView>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1 },
  press: { alignItems: 'center', paddingVertical: 8, minHeight: 44 },
  shadow: { shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 6 },
  label: { color: '#fff', fontSize: 11.5, fontWeight: '500', marginTop: 6, maxWidth: 78, textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } },
});
