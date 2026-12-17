import * as Haptics from 'expo-haptics';

let enabled = true;
export const setHapticsEnabled = (v: boolean) => {
  enabled = v;
};

// Feedback tátil leve: confirma a ação sem exigir olhar para a tela (Doherty / feedback imediato).
export const tap = () => enabled && Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
export const thud = () => enabled && Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
export const select = () => enabled && Haptics.selectionAsync().catch(() => {});
