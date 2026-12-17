const { View } = require('react-native');
const id = (v) => v;
module.exports = {
  __esModule: true,
  default: { View },
  useSharedValue: (v) => ({ value: v }),
  useAnimatedStyle: () => ({}),
  withSpring: id,
  withTiming: id,
  withRepeat: id,
  withSequence: (...a) => a[a.length - 1],
  cancelAnimation: () => {},
  ReduceMotion: { System: 'system' },
  ReducedMotionConfig: () => null,
};
