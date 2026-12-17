/**
 * Tokens de design. Cada valor aplica uma lei/princípio de UX (veja docs/UX-LAWS.md):
 * - espaçamento em múltiplos de 8 (ritmo visual, Lei da Proximidade)
 * - alvo de toque mínimo de 44pt (Lei de Fitts / Apple HIG)
 * - animações abaixo de 400 ms (Limiar de Doherty)
 */
export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;
export const touch = { min: 44 } as const;
export const motion = { fast: 140, base: 240, slow: 380, stagger: 45 } as const;
export const font = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;
export const type = {
  caption: 12,
  footnote: 13,
  body: 15,
  headline: 17,
  title: 28,
  display: 34,
} as const;

/** Atalhos de transição do Moti (os tipos do Moti não aceitam literais diretamente). */
export const spring = (o: { damping?: number; stiffness?: number; delay?: number } = {}): any => ({ type: 'spring', ...o });
export const timing = (o: { duration?: number; delay?: number } = {}): any => ({ type: 'timing', ...o });
