import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSettings } from '../hooks/useSettings';

export function WallpaperView() {
  const { wallpaper } = useSettings();
  const { width, height } = useWindowDimensions();
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient colors={wallpaper.colors} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} />
      {wallpaper.blobs.map((b, i) => {
        const d = Math.max(width, height) * b.size;
        return (
          <LinearGradient
            key={i}
            colors={[b.color + 'AA', b.color + '00']}
            start={{ x: 0.5, y: 0.5 }}
            end={{ x: 1, y: 1 }}
            style={{
              position: 'absolute',
              left: b.x * width - d / 2,
              top: b.y * height - d / 2,
              width: d,
              height: d,
              borderRadius: d / 2,
              opacity: 0.55,
            }}
          />
        );
      })}
    </View>
  );
}
