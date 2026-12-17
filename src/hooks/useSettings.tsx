import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance, Wallpaper, wallpapers } from '../theme/themes';

type Settings = {
  wallpaperKey: string;
  appearance: Appearance;
  iconSize: number;
  showLabels: boolean;
};
const DEFAULTS: Settings = { wallpaperKey: 'aurora', appearance: 'dark', iconSize: 60, showLabels: true };
const KEY = 'cora.settings.v2';

type Ctx = {
  settings: Settings;
  wallpaper: Wallpaper;
  /** tint do vidro (blur) */
  glass: { tint: 'dark' | 'light'; fill: string; border: string; text: string; muted: string };
  update: (patch: Partial<Settings>) => void;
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
    return {
      settings,
      wallpaper: wallpapers[settings.wallpaperKey] ?? wallpapers.aurora,
      glass: {
        tint: dark ? 'dark' : 'light',
        fill: dark ? 'rgba(30,30,40,0.35)' : 'rgba(255,255,255,0.45)',
        border: dark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.7)',
        text: dark ? '#FFFFFF' : '#14141F',
        muted: dark ? 'rgba(255,255,255,0.62)' : 'rgba(20,20,31,0.55)',
      },
      update: (patch) =>
        setSettings((prev) => {
          const next = { ...prev, ...patch };
          AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
          return next;
        }),
    };
  }, [settings]);

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings fora do SettingsProvider');
  return ctx;
}
