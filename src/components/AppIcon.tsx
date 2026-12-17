import React, { useRef } from 'react';
import { Animated, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { InstalledApp } from '../../modules/cora-launcher';
import { useSettings } from '../hooks/useSettings';

type Props = {
  app: InstalledApp;
  size?: number;
  showLabel?: boolean;
  onPress: (app: InstalledApp) => void;
  onLongPress?: (app: InstalledApp) => void;
};

const PALETTE = ['#FF6B6B', '#FFA94D', '#FFD43B', '#51CF66', '#22B8CF', '#4C6EF5', '#9775FA', '#F06595'];
const colorFor = (s: string) => PALETTE[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % PALETTE.length];
const RADIUS = { squircle: 0.225, circle: 0.5, square: 0.08 };

export function AppIcon({ app, size = 60, showLabel = true, onPress, onLongPress }: Props) {
  const { settings } = useSettings();
  const scale = useRef(new Animated.Value(1)).current;
  const radius = size * RADIUS[settings.iconShape];

  const to = (v: number) => Animated.spring(scale, { toValue: v, useNativeDriver: true, speed: 40, bounciness: 6 }).start();

  return (
    <Pressable
      style={styles.wrap}
      onPressIn={() => to(0.88)}
      onPressOut={() => to(1)}
      onPress={() => onPress(app)}
      onLongPress={() => onLongPress?.(app)}
      accessibilityLabel={app.label}
    >
      <Animated.View style={[styles.shadow, { borderRadius: radius, transform: [{ scale }] }]}>
        {app.icon ? (
          <Image
            source={{ uri: `data:image/png;base64,${app.icon}` }}
            style={{ width: size, height: size, borderRadius: radius }}
          />
        ) : (
          <View
            style={{
              width: size,
              height: size,
              borderRadius: radius,
              backgroundColor: app.glyph ? settings.accent : colorFor(app.label),
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ color: '#fff', fontSize: size * 0.44, fontWeight: '700' }}>{app.glyph ?? app.label.charAt(0)}</Text>
          </View>
        )}
      </Animated.View>
      {showLabel && settings.showLabels && (
        <Text numberOfLines={1} style={styles.label}>
          {app.label}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', flex: 1, paddingVertical: 8 },
  shadow: {
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  label: {
    color: '#fff',
    fontSize: 11.5,
    fontWeight: '500',
    marginTop: 6,
    maxWidth: 78,
    textShadowColor: 'rgba(0,0,0,0.45)',
    textShadowRadius: 4,
    textShadowOffset: { width: 0, height: 1 },
  },
});
