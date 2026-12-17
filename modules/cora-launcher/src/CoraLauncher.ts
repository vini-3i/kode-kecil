import { requireOptionalNativeModule } from 'expo-modules-core';

export type InstalledApp = {
  packageName: string;
  label: string;
  /** PNG em base64 */
  icon: string;
};

type Native = {
  getInstalledApps(): Promise<InstalledApp[]>;
  launchApp(packageName: string): boolean;
  openAppInfo(packageName: string): void;
  uninstallApp(packageName: string): void;
  openSystemSettings(action: string): boolean;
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
