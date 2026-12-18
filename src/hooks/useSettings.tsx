import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import { setHapticsEnabled } from '../haptics';
import { Wallpaper, wallpapers } from '../theme/themes';

export type IconShape = 'squircle' | 'circle' | 'square';
export type WidgetKind = 'date' | 'day' | 'battery' | 'none';
export type AppearanceSetting = 'auto' | 'dark' | 'light';
export type AnimationLevel = 'full' | 'reduced' | 'none';
export type HomeLayout = 'grid' | 'list' | 'minimal';
export type DoubleTap = 'none' | 'search' | 'shade' | 'settings';
export type IconStyle = 'color' | 'tinted';
export type TodayWidget = 'battery' | 'day' | 'notifications' | 'frequent' | 'shortcuts';
export const TODAY_WIDGETS: TodayWidget[] = ['battery', 'day', 'notifications', 'frequent', 'shortcuts'];

export type Settings = {
  // Aparência
  appearance: AppearanceSetting;
  wallpaperKey: string;
  customBg: boolean;
  bgColor1: string;
  bgColor2: string;
  accent: string;
  blur: boolean;
  iconStyle: IconStyle;
  // Layout
  homeLayout: HomeLayout;
  columns: number;
  iconSize: number;
  iconShape: IconShape;
  showLabels: boolean;
  showDock: boolean;
  showSearchPill: boolean;
  showBadges: boolean;
  clockStyle: 'grande' | 'compacto';
  showGreeting: boolean;
  widgetLeft: WidgetKind;
  widgetRight: WidgetKind;
  // Apps
  /** apps da tela inicial, em ordem (vazio = todos) */
  homePackages: string[];
  dockPackages: string[];
  hiddenPackages: string[];
  launchCounts: Record<string, number>;
  librarySort: 'az' | 'usage';
  libraryCategories: boolean;
  // Hoje
  todayWidgets: TodayWidget[];
  // Barra de status do Cora
  fullscreen: boolean;
  status24h: boolean;
  showBatteryPct: boolean;
  // Movimento e toque
  animations: AnimationLevel;
  haptics: boolean;
  pullToSearch: boolean;
  swipeUp: boolean;
  doubleTap: DoubleTap;
  openAnimation: boolean;
  // Sistema
  autoUpdate: boolean;
  onboarded: boolean;
};

export const DEFAULTS: Settings = {
  appearance: 'auto',
  wallpaperKey: 'meianoite',
  customBg: false,
  bgColor1: '#0A0F2C',
  bgColor2: '#2B1B6B',
  accent: '#7B5CFF',
  blur: true,
  iconStyle: 'color',
  homeLayout: 'grid',
  columns: 4,
  iconSize: 58,
  iconShape: 'squircle',
  showLabels: true,
  showDock: true,
  showSearchPill: true,
  showBadges: true,
  clockStyle: 'grande',
  showGreeting: true,
  widgetLeft: 'date',
  widgetRight: 'day',
  homePackages: [],
  dockPackages: [],
  hiddenPackages: [],
  launchCounts: {},
  librarySort: 'az',
  libraryCategories: true,
  todayWidgets: ['battery', 'day', 'notifications', 'frequent', 'shortcuts'],
  fullscreen: true,
  status24h: true,
  showBatteryPct: true,
  animations: 'full',
  haptics: true,
  pullToSearch: true,
  swipeUp: true,
  doubleTap: 'search',
  openAnimation: true,
  autoUpdate: true,
  onboarded: false,
};

const KEY = 'cora.settings.v5';
const PREV_KEY = 'cora.settings.v4';
const OLD_KEY = 'cora.settings.v3';

const ENUMS: Partial<Record<keyof Settings, readonly unknown[]>> = {
  appearance: ['auto', 'dark', 'light'],
  iconShape: ['squircle', 'circle', 'square'],
  clockStyle: ['grande', 'compacto'],
  widgetLeft: ['date', 'day', 'battery', 'none'],
  widgetRight: ['date', 'day', 'battery', 'none'],
  librarySort: ['az', 'usage'],
  animations: ['full', 'reduced', 'none'],
  columns: [4, 5, 6],
  homeLayout: ['grid', 'list', 'minimal'],
  iconStyle: ['color', 'tinted'],
  doubleTap: ['none', 'search', 'shade', 'settings'],
};
const HEX = /^#[0-9a-f]{6}$/i;

/** Aceita só chaves e valores válidos (usado ao carregar e ao importar configurações). */
export function sanitize(input: unknown): Partial<Settings> {
  const out: Record<string, unknown> = {};
  if (!input || typeof input !== 'object') return out;
  const src = input as Record<string, unknown>;
  for (const key of Object.keys(DEFAULTS) as (keyof Settings)[]) {
    if (!(key in src)) continue;
    const v = src[key];
    const def = DEFAULTS[key];
    if (Array.isArray(def)) {
      if (!Array.isArray(v) || !v.every((x) => typeof x === 'string')) continue;
      if (key === 'todayWidgets') out[key] = [...new Set(v)].filter((x) => (TODAY_WIDGETS as string[]).includes(x));
      else out[key] = v.slice(0, 500);
    } else if (key === 'launchCounts') {
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        const clean: Record<string, number> = {};
        for (const [k, n] of Object.entries(v)) if (typeof n === 'number' && Number.isFinite(n)) clean[k] = n;
        out[key] = clean;
      }
    } else if (typeof v !== typeof def) {
      continue;
    } else if (ENUMS[key]) {
      if (ENUMS[key]!.includes(v)) out[key] = v;
    } else if (key === 'bgColor1' || key === 'bgColor2' || key === 'accent') {
      if (typeof v === 'string' && HEX.test(v)) out[key] = v;
    } else if (key === 'iconSize') {
      if (typeof v === 'number' && v >= 40 && v <= 80) out[key] = v;
    } else if (key === 'wallpaperKey') {
      if (typeof v === 'string' && wallpapers[v]) out[key] = v;
    } else {
      out[key] = v;
    }
  }
  return out as Partial<Settings>;
}

type Ctx = {
  /** true depois de ler as configurações salvas (evita piscar a tela de boas-vindas) */
  loaded: boolean;
  settings: Settings;
  wallpaper: Wallpaper;
  dark: boolean;
  glass: { tint: 'dark' | 'light'; fill: string; fillSolid: string; border: string; text: string; muted: string };
  update: (patch: Partial<Settings>) => void;
  reset: () => void;
  trackLaunch: (pkg: string) => void;
  exportSettings: () => string;
  /** retorna mensagem de erro, ou null se importou */
  importSettings: (raw: string) => string | null;
};
const SettingsContext = createContext<Ctx | null>(null);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [loaded, setLoaded] = useState(false);
  const scheme = useColorScheme();

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(KEY);
        if (raw) {
          setSettings({ ...DEFAULTS, ...sanitize(JSON.parse(raw)) });
          return;
        }
        // v4 → v5: mantém tudo e pula as boas-vindas para quem já usava o Cora.
        const prev = await AsyncStorage.getItem(PREV_KEY);
        if (prev) {
          setSettings(save({ ...DEFAULTS, ...sanitize(JSON.parse(prev)), onboarded: true }));
          return;
        }
        // Migração da versão anterior (v3): widgets de data/progresso viraram "esquerdo/direito".
        const old = await AsyncStorage.getItem(OLD_KEY);
        if (old) {
          const o = JSON.parse(old);
          setSettings({
            ...DEFAULTS,
            onboarded: true,
            ...sanitize(o),
            widgetLeft: o.widgetDay === false ? 'none' : 'date',
            widgetRight: o.widgetProgress === false ? 'none' : 'day',
          });
        }
      } catch {
        // configurações corrompidas: segue com o padrão
      } finally {
        setLoaded(true);
      }
    })();
  }, []);

  useEffect(() => setHapticsEnabled(settings.haptics), [settings.haptics]);

  const save = useCallback((next: Settings) => {
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
    return next;
  }, []);

  const value = useMemo<Ctx>(() => {
    const dark = settings.appearance === 'auto' ? scheme !== 'light' : settings.appearance === 'dark';
    const base = wallpapers[settings.wallpaperKey] ?? wallpapers.aurora;
    const wallpaper: Wallpaper = settings.customBg
      ? { name: 'Personalizado', colors: [settings.bgColor1, settings.bgColor1, settings.bgColor2], blobs: [{ color: settings.accent, x: 0.8, y: 0.2, size: 0.8 }] }
      : base;
    return {
      loaded,
      settings,
      wallpaper,
      dark,
      glass: {
        tint: dark ? 'dark' : 'light',
        fill: dark ? 'rgba(30,30,40,0.35)' : 'rgba(255,255,255,0.45)',
        fillSolid: dark ? 'rgba(28,28,38,0.82)' : 'rgba(255,255,255,0.85)',
        border: dark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.7)',
        text: dark ? '#FFFFFF' : '#14141F',
        muted: dark ? 'rgba(255,255,255,0.62)' : 'rgba(20,20,31,0.55)',
      },
      update: (patch) => setSettings((prev) => save({ ...prev, ...patch })),
      reset: () => setSettings((prev) => save({ ...DEFAULTS, launchCounts: prev.launchCounts })),
      trackLaunch: (pkg) =>
        setSettings((prev) => save({ ...prev, launchCounts: { ...prev.launchCounts, [pkg]: (prev.launchCounts[pkg] ?? 0) + 1 } })),
      exportSettings: () => {
        const { launchCounts: _omit, ...rest } = settings;
        return JSON.stringify({ app: 'cora-launcher', version: 1, settings: rest }, null, 2);
      },
      importSettings: (raw) => {
        try {
          const parsed = JSON.parse(raw);
          const patch = sanitize(parsed?.settings ?? parsed);
          if (Object.keys(patch).length === 0) return 'Nenhuma configuração válida encontrada.';
          setSettings((prev) => save({ ...prev, ...patch, launchCounts: prev.launchCounts }));
          return null;
        } catch {
          return 'Texto inválido: cole o JSON exportado pelo Cora.';
        }
      },
    };
  }, [settings, scheme, save, loaded]);

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings fora do SettingsProvider');
  return ctx;
}
