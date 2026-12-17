import * as Haptics from 'expo-haptics';

// Feedback tátil leve: confirma a ação sem exigir olhar para a tela (Doherty / feedback imediato).
export const tap = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
export const thud = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
export const select = () => Haptics.selectionAsync().catch(() => {});
