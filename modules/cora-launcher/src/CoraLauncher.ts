import { requireOptionalNativeModule } from 'expo-modules-core';

export type InstalledApp = {
  packageName: string;
  label: string;
  /** PNG em base64 */
  icon: string;
  /** Emoji para apps virtuais do Cora (ex.: Ajustes) */
  glyph?: string;
};

export type CoraNotification = {
  key: string;
  packageName: string;
  appName: string;
  title: string;
  text: string;
  time: number;
};

type Subscription = { remove(): void };

export type VolumeStream = 'music' | 'ring' | 'alarm';
export type Volume = { value: number; max: number };
export type SystemState = {
  brightness: number; // 0..1
  music: Volume;
  ring: Volume;
  alarm: Volume;
  wifi: boolean;
  bluetooth: boolean;
  torch: boolean;
  autoRotate: boolean;
  canWrite: boolean;
  autoBrightness: boolean;
  screenTimeout: number; // ms
  ringerMode: 0 | 1 | 2; // silencioso, vibrar, normal
  dnd: boolean;
  dndAccess: boolean;
};

export type SystemInfo = {
  batteryLevel: number;
  charging: boolean;
  plugged: string;
  temperature: number;
  voltage: number;
  health: string;
  storageTotal: number;
  storageFree: number;
  memTotal: number;
  memFree: number;
  model: string;
  android: string;
  sdk: number;
  patch: string;
};

export type AppDetails = {
  versionName: string;
  versionCode: number;
  firstInstall: number;
  lastUpdate: number;
  apkSize: number;
  installer: string;
  targetSdk: number;
  system: boolean;
  enabled: boolean;
  permissions: string[];
  requested: number;
};
export type UsageEntry = { packageName: string; ms: number; last: number };

export type MediaInfo = { packageName: string; title: string; artist: string; playing: boolean };
type Result = 'ok' | 'needs_permission';

type Native = {
  getInstalledApps(): Promise<InstalledApp[]>;
  launchApp(packageName: string): boolean;
  openAppInfo(packageName: string): void;
  uninstallApp(packageName: string): void;
  openSystemSettings(action: string): boolean;
  setImmersive(enabled: boolean): void;
  isDefaultLauncher(): boolean;
  openHomeSettings(): boolean;
  getSystemState(): SystemState;
  setBrightness(value: number): 'ok' | 'needs_permission';
  setAutoRotate(on: boolean): 'ok' | 'needs_permission';
  openWriteSettings(): boolean;
  setVolume(stream: VolumeStream, value: number): boolean;
  setTorch(on: boolean): boolean;
  openPanel(name: 'wifi' | 'internet' | 'volume' | 'nfc'): boolean;
  setAutoBrightness(on: boolean): Result;
  setScreenTimeout(ms: number): Result;
  setRingerMode(mode: number): 'ok' | 'needs_dnd_access';
  setDnd(on: boolean): Result;
  openDndAccess(): boolean;
  getSystemInfo(): SystemInfo;
  getAppDetails(pkg: string): AppDetails | null;
  openAppNotificationSettings(pkg: string): boolean;
  hasUsageAccess(): boolean;
  openUsageAccess(): boolean;
  getUsage(): UsageEntry[];
  getMedia(): MediaInfo | null;
  mediaControl(action: 'play' | 'pause' | 'next' | 'previous'): boolean;
  isNotificationAccessGranted(): boolean;
  openNotificationAccessSettings(): void;
  getNotifications(): Promise<CoraNotification[]>;
  dismissNotification(key: string): void;
  clearNotifications(): void;
  openNotification(key: string): boolean;
  getVersionInfo(): { versionCode: number; versionName: string };
  downloadAndInstall(url: string): Promise<'installing' | 'needs_permission'>;
  getPendingCrash(): string | null;
  clearPendingCrash(): void;
  getPreviousCrash(): string | null;
  markBootOk(): void;
  addListener(event: string, cb: (payload: any) => void): Subscription;
};

const native = requireOptionalNativeModule<Native>('CoraLauncher');

/** true quando rodando num build Android com o módulo nativo. */
export const isNativeAvailable = native != null;

// Apps de exemplo para desenvolver a interface sem o módulo nativo.
const DEMO_APPS: InstalledApp[] = [
  'Telefone', 'Mensagens', 'Câmera', 'Galeria', 'Relógio', 'Calculadora', 'Mapas', 'Música',
  'Navegador', 'Email', 'Agenda', 'Notas', 'Arquivos', 'Loja', 'Clima', 'Configurações',
].map((label) => ({ packageName: `demo.${label.toLowerCase()}`, label, icon: '' }));

export async function getInstalledApps(): Promise<InstalledApp[]> {
  return native ? native.getInstalledApps() : DEMO_APPS;
}
export const launchApp = (pkg: string) => native?.launchApp(pkg) ?? false;
export const openAppInfo = (pkg: string) => native?.openAppInfo(pkg);
export const uninstallApp = (pkg: string) => native?.uninstallApp(pkg);
export const openSystemSettings = (action: string) => native?.openSystemSettings(action) ?? false;

export const setImmersive = (enabled: boolean) => native?.setImmersive(enabled);
export const isDefaultLauncher = () => native?.isDefaultLauncher() ?? false;
export const openHomeSettings = () => native?.openHomeSettings() ?? false;

// Estado de exemplo para desenvolver sem o módulo nativo.
const demo: SystemState = {
  brightness: 0.6, music: { value: 8, max: 15 }, ring: { value: 5, max: 7 }, alarm: { value: 4, max: 7 },
  wifi: true, bluetooth: false, torch: false, autoRotate: true, canWrite: true,
  autoBrightness: false, screenTimeout: 60000, ringerMode: 2, dnd: false, dndAccess: true,
};
export const getSystemState = (): SystemState => {
  try {
    return native ? native.getSystemState() : { ...demo };
  } catch {
    return { ...demo };
  }
};
export const setBrightness = (v: number) => {
  if (!native) { demo.brightness = v; return 'ok' as const; }
  return native.setBrightness(v);
};
export const setAutoRotate = (on: boolean) => {
  if (!native) { demo.autoRotate = on; return 'ok' as const; }
  return native.setAutoRotate(on);
};
export const openWriteSettings = () => native?.openWriteSettings() ?? false;
export const setVolume = (stream: VolumeStream, value: number) => {
  if (!native) { demo[stream] = { ...demo[stream], value }; return true; }
  return native.setVolume(stream, value);
};
export const setTorch = (on: boolean) => {
  if (!native) { demo.torch = on; return true; }
  return native.setTorch(on);
};
export const setAutoBrightness = (on: boolean): Result => {
  if (!native) { demo.autoBrightness = on; return 'ok'; }
  return native.setAutoBrightness(on);
};
export const setScreenTimeout = (ms: number): Result => {
  if (!native) { demo.screenTimeout = ms; return 'ok'; }
  return native.setScreenTimeout(ms);
};
export const setRingerMode = (mode: 0 | 1 | 2) => {
  if (!native) { demo.ringerMode = mode; return 'ok' as const; }
  return native.setRingerMode(mode);
};
export const setDnd = (on: boolean): Result => {
  if (!native) { demo.dnd = on; return 'ok'; }
  return native.setDnd(on);
};
export const openDndAccess = () => native?.openDndAccess() ?? false;
const DEMO_INFO: SystemInfo = {
  batteryLevel: 74, charging: false, plugged: '', temperature: 31.5, voltage: 3.9, health: 'Boa',
  storageTotal: 128e9, storageFree: 48e9, memTotal: 8e9, memFree: 3e9,
  model: 'Demo Aparelho', android: '15', sdk: 35, patch: '2026-11-01',
};
export const getSystemInfo = (): SystemInfo => {
  try {
    return native ? native.getSystemInfo() : DEMO_INFO;
  } catch {
    return DEMO_INFO;
  }
};
export const getAppDetails = (pkg: string): AppDetails | null => {
  try {
    if (native) return native.getAppDetails(pkg);
  } catch {
    return null;
  }
  return {
    versionName: '1.0', versionCode: 1, firstInstall: Date.now() - 9e8, lastUpdate: Date.now() - 1e8, apkSize: 48e6,
    installer: 'com.android.vending', targetSdk: 35, system: false, enabled: true,
    permissions: ['android.permission.CAMERA', 'android.permission.RECORD_AUDIO', 'android.permission.POST_NOTIFICATIONS'], requested: 9,
  };
};
export const openAppNotificationSettings = (pkg: string) => native?.openAppNotificationSettings(pkg) ?? false;
export const hasUsageAccess = () => native?.hasUsageAccess() ?? true;
export const openUsageAccess = () => native?.openUsageAccess() ?? false;
export const getUsage = (): UsageEntry[] => {
  try {
    if (native) return native.getUsage();
  } catch {
    return [];
  }
  return DEMO_APPS.slice(0, 6).map((a, i) => ({ packageName: a.packageName, ms: (60 - i * 8) * 60000, last: Date.now() - i * 3e6 }));
};
export const getMedia = (): MediaInfo | null => {
  try {
    return native ? native.getMedia() : null;
  } catch {
    return null;
  }
};
export const mediaControl = (a: 'play' | 'pause' | 'next' | 'previous') => native?.mediaControl(a) ?? false;
export function onPackagesChanged(cb: () => void): () => void {
  if (!native) return () => {};
  const sub = native.addListener('onPackagesChanged', cb);
  return () => sub.remove();
}
export const openPanel = (name: 'wifi' | 'internet' | 'volume' | 'nfc') => native?.openPanel(name) ?? false;

export const isNotificationAccessGranted = () => native?.isNotificationAccessGranted() ?? false;
export const openNotificationAccessSettings = () => native?.openNotificationAccessSettings();
export const getNotifications = async () => (native ? native.getNotifications() : []);
export const dismissNotification = (key: string) => native?.dismissNotification(key);
export const clearNotifications = () => native?.clearNotifications();
export const openNotification = (key: string) => native?.openNotification(key) ?? false;
export function onNotificationsChanged(cb: () => void): () => void {
  const sub = native?.addListener('onNotificationsChanged', cb);
  return () => sub?.remove();
}

export const getVersionInfo = () => native?.getVersionInfo() ?? { versionCode: 0, versionName: "dev" };
export const downloadAndInstall = (url: string) =>
  native ? native.downloadAndInstall(url) : Promise.reject(new Error('Disponível só no app instalado'));
export function onDownloadProgress(cb: (pct: number) => void): () => void {
  const sub = native?.addListener('onDownloadProgress', (e: { progress: number }) => cb(e.progress));
  return () => sub?.remove();
}

// ---- Relatório de falhas ----
export const getPendingCrash = () => native?.getPendingCrash() ?? null;
export const clearPendingCrash = () => native?.clearPendingCrash();
export const getPreviousCrash = () => native?.getPreviousCrash() ?? null;
export const markBootOk = () => native?.markBootOk();
