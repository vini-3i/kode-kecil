import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { InstalledApp } from '../../modules/cora-launcher';
import { useSettings } from '../hooks/useSettings';

type Props = {
  app: InstalledApp;
  size?: number;
  showLabel?: boolean;
  onPress: (app: InstalledApp) => void;
  onLongPress?: (app: InstalledApp) => void;
};

export function AppIcon({ app, size = 60, showLabel = true, onPress, onLongPress }: Props) {
  const { theme } = useSettings();
  return (
    <Pressable
      style={styles.wrap}
      onPress={() => onPress(app)}
      onLongPress={() => onLongPress?.(app)}
      accessibilityLabel={app.label}
    >
      {app.icon ? (
        <Image
          source={{ uri: `data:image/png;base64,${app.icon}` }}
          style={{ width: size, height: size, borderRadius: size * 0.26 }}
        />
      ) : (
        <View
          style={{
            width: size,
            height: size,
            borderRadius: size * 0.26,
            backgroundColor: theme.accent,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ color: '#fff', fontSize: size * 0.42, fontWeight: '700' }}>
            {app.label.charAt(0)}
          </Text>
        </View>
      )}
      {showLabel && (
        <Text numberOfLines={1} style={[styles.label, { color: theme.text }]}>
          {app.label}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', flex: 1, paddingVertical: 8 },
  label: { fontSize: 12, marginTop: 6, maxWidth: 80 },
});
