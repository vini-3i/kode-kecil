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

type Native = {
  getInstalledApps(): Promise<InstalledApp[]>;
  launchApp(packageName: string): boolean;
  openAppInfo(packageName: string): void;
  uninstallApp(packageName: string): void;
  openSystemSettings(action: string): boolean;
  setImmersive(enabled: boolean): void;
  isDefaultLauncher(): boolean;
  openHomeSettings(): boolean;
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

export const getVersionInfo = () => native?.getVersionInfo() ?? { versionCode: 0, versionName: 'dev' };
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
