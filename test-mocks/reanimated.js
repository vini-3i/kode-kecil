const { View } = require('react-native');
module.exports = {
  __esModule: true,
  default: { View },
  useSharedValue: (v) => ({ value: v }),
  useAnimatedStyle: () => ({}),
  withSpring: (v) => v,
  withTiming: (v) => v,
  ReduceMotion: { System: 'system' },
  ReducedMotionConfig: () => null,
};
