const store = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: async (k) => (k in store ? store[k] : null),
  setItem: async (k, v) => {
    store[k] = v;
  },
}));
globalThis.mockAsyncStore = store;
