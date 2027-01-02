/* global jest */
// Animations have no native side in tests, so values jump to their end at once. Lists only what the app
// uses; the mock shipped with react-native-reanimated 4.7 does not load without its native part.
jest.mock('react-native-worklets', () => ({ scheduleOnRN: (fn, ...args) => fn(...args) }));
jest.mock('react-native-reanimated', () => {
  const { useState } = require('react');
  const { View } = require('react-native');
  const box = (initial) => {
    let value = initial;
    return { get: () => value, set: (next) => (value = typeof next === 'function' ? next(value) : next) };
  };
  const effect = new Proxy({}, { get: (_, name) => (name === '$$typeof' ? undefined : () => effect) });
  return {
    __esModule: true,
    default: { View, createAnimatedComponent: (component) => component },
    useSharedValue: (initial) => useState(() => box(initial))[0],
    useAnimatedStyle: (style) => style(),
    useDerivedValue: (value) => ({ get: value }),
    withTiming: (to, _options, done) => {
      done?.(true);
      return to;
    },
    withSpring: (to) => to,
    interpolate: (_value, _from, to) => to[to.length - 1],
    interpolateColor: (_value, _from, to) => to[to.length - 1],
    ReduceMotion: {},
    withRepeat: (value) => value,
    cancelAnimation: () => {},
    Easing: { out: (f) => f, in: (f) => f, cubic: (x) => x, quad: (x) => x, linear: (x) => x },
    FadeIn: effect,
    FadeInDown: effect,
    FadeOutDown: effect,
  };
});
jest.mock('react-native-gesture-handler', () => ({
  usePanGesture: () => ({}),
  GestureDetector: ({ children }) => children,
  GestureHandlerRootView: require('react-native').View,
}));
