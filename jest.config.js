module.exports = {
  preset: 'jest-expo',
  resolver: 'react-native-worklets/jest/resolver',
  setupFiles: ['./jest.setup.js'],
  moduleNameMapper: { '\\.css$': '<rootDir>/jest.css-stub.js' },
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/grau/'],
  modulePathIgnorePatterns: ['<rootDir>/grau/'],
  testMatch: ['**/__tests__/**/*.test.{ts,tsx}'],
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|react-native-reanimated|react-native-worklets|react-native-svg|moti|nativewind|react-native-css-interop)',
  ],
};
