import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance, Wallpaper, wallpapers } from '../theme/themes';

export type IconShape = 'squircle' | 'circle' | 'square';

export type Settings = {
  // Aparência
  appearance: Appearance;
  wallpaperKey: string;
  customBg: boolean;
  bgColor1: string;
  bgColor2: string;
  accent: string;
  // Layout
  columns: number;
  iconSize: number;
  iconShape: IconShape;
  showLabels: boolean;
  showDock: boolean;
  clockStyle: 'grande' | 'compacto';
  widgetDay: boolean;
  widgetProgress: boolean;
  // Barra de status do Cora
  fullscreen: boolean;
  status24h: boolean;
  showBatteryPct: boolean;
  // Sistema
  autoUpdate: boolean;
};

export const DEFAULTS: Settings = {
  appearance: 'dark',
  wallpaperKey: 'aurora',
  customBg: false,
  bgColor1: '#0A0F2C',
  bgColor2: '#2B1B6B',
  accent: '#7B5CFF',
  columns: 4,
  iconSize: 60,
  iconShape: 'squircle',
  showLabels: true,
  showDock: true,
  clockStyle: 'grande',
  widgetDay: true,
  widgetProgress: true,
  fullscreen: true,
  status24h: true,
  showBatteryPct: true,
  autoUpdate: true,
};

const KEY = 'cora.settings.v3';

type Ctx = {
  settings: Settings;
  wallpaper: Wallpaper;
  glass: { tint: 'dark' | 'light'; fill: string; border: string; text: string; muted: string };
  update: (patch: Partial<Settings>) => void;
  reset: () => void;
};
const SettingsContext = createContext<Ctx | null>(null);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<Settings>(DEFAULTS);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw: string | null) => raw && setSettings({ ...DEFAULTS, ...JSON.parse(raw) }))
      .catch(() => {});
  }, []);

  const value = useMemo<Ctx>(() => {
    const dark = settings.appearance === 'dark';
    const base = wallpapers[settings.wallpaperKey] ?? wallpapers.aurora;
    const wallpaper: Wallpaper = settings.customBg
      ? {
          name: 'Personalizado',
          colors: [settings.bgColor1, settings.bgColor1, settings.bgColor2],
          blobs: [{ color: settings.accent, x: 0.8, y: 0.2, size: 0.8 }],
        }
      : base;
    const save = (next: Settings) => {
      AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
      return next;
    };
    return {
      settings,
      wallpaper,
      glass: {
        tint: dark ? 'dark' : 'light',
        fill: dark ? 'rgba(30,30,40,0.35)' : 'rgba(255,255,255,0.45)',
        border: dark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.7)',
        text: dark ? '#FFFFFF' : '#14141F',
        muted: dark ? 'rgba(255,255,255,0.62)' : 'rgba(20,20,31,0.55)',
      },
      update: (patch) => setSettings((prev) => save({ ...prev, ...patch })),
      reset: () => setSettings(save(DEFAULTS)),
    };
  }, [settings]);

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings fora do SettingsProvider');
  return ctx;
}
