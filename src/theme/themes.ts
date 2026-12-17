export type Theme = {
  name: string;
  background: string[];
  surface: string;
  surfaceStrong: string;
  text: string;
  textMuted: string;
  accent: string;
  statusBar: 'light' | 'dark';
};

export const themes: Record<string, Theme> = {
  noite: {
    name: 'Cora Noite',
    background: ['#0B0B12', '#1A1030'],
    surface: 'rgba(255,255,255,0.08)',
    surfaceStrong: 'rgba(255,255,255,0.16)',
    text: '#FFFFFF',
    textMuted: 'rgba(255,255,255,0.6)',
    accent: '#8B7CFF',
    statusBar: 'light',
  },
  aurora: {
    name: 'Cora Aurora',
    background: ['#E8F1FF', '#F6E9FF'],
    surface: 'rgba(0,0,0,0.05)',
    surfaceStrong: 'rgba(0,0,0,0.10)',
    text: '#14141F',
    textMuted: 'rgba(20,20,31,0.55)',
    accent: '#5B4BFF',
    statusBar: 'dark',
  },
};

export type ThemeKey = keyof typeof themes;
