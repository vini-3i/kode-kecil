import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'grau-rush:trace';
export type Trace = { stage: string; mode: number; gpu: string; ok: boolean };

let cur: Trace = { stage: '', mode: 0, gpu: '', ok: true };

/** Grava a etapa ANTES de executá-la: se o app cair nativamente, a próxima abertura sabe onde foi. */
export async function trace(stage: string, patch: Partial<Trace> = {}) {
  cur = { ...cur, ...patch, stage, ok: stage === 'ok' };
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(cur));
  } catch {
    /* sem armazenamento */
  }
}

export async function readTrace(): Promise<Trace | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? { ...cur, ...JSON.parse(raw) } : null;
  } catch {
    return null;
  }
}

/** Modo gráfico da próxima partida: sobe de nível se a anterior caiu na hora de desenhar. */
export function nextMode(t: Trace | null): number {
  if (!t || t.ok || !t.stage) return t?.mode ?? 0;
  return Math.min(2, (t.mode ?? 0) + 1);
}
