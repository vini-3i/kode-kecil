import { getVersionInfo } from '../modules/cora-launcher';

/**
 * Esquema de versão: build = A.B.C e versão = B.C.
 * A = número da build (versionCode), B.C = versionName (ex.: 3.11) → build 11.3.11.
 */
export function formatVersion() {
  const { versionCode, versionName } = getVersionInfo();
  const ok = /^\d+\.\d+$/.test(versionName);
  return {
    code: versionCode,
    version: versionName,
    build: ok ? `${versionCode}.${versionName}` : `${versionCode}`,
  };
}
