import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'grau-rush:v1';
export type Saved = { best: number; color: number; bestWheelie: number; bike: number };
export const DEFAULT_SAVED: Saved = { best: 0, color: 0, bestWheelie: 0, bike: 0 };

export async function loadSaved(): Promise<Saved> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? { ...DEFAULT_SAVED, ...JSON.parse(raw) } : DEFAULT_SAVED;
  } catch {
    return DEFAULT_SAVED;
  }
}

export async function saveSaved(s: Saved): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* sem armazenamento: segue o jogo */
  }
}
