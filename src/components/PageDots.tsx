import React from 'react';
import { Animated, StyleSheet, View } from 'react-native';

export function PageDots({ count, scrollX, width }: { count: number; scrollX: Animated.Value; width: number }) {
  return (
    <View style={styles.row} pointerEvents="none">
      {Array.from({ length: count }, (_, i) => {
        const range = [(i - 1) * width, i * width, (i + 1) * width];
        return (
          <Animated.View
            key={i}
            style={[
              styles.dot,
              {
                opacity: scrollX.interpolate({ inputRange: range, outputRange: [0.35, 1, 0.35], extrapolate: 'clamp' }),
                transform: [{ scale: scrollX.interpolate({ inputRange: range, outputRange: [0.8, 1.25, 0.8], extrapolate: 'clamp' }) }],
              },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center', gap: 8, paddingVertical: 10 },
  dot: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: '#fff' },
});
