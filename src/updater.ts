import { getVersionInfo } from '../modules/cora-launcher';

export const REPO = 'vini-3i/kode-kecil';

export type UpdateInfo = {
  build: number;
  name: string;
  notes: string;
  url: string;
};

/**
 * Consulta a última release do GitHub. O CI publica cada build com a tag `build-N`,
 * e N é o versionCode do APK. Se N for maior que o do app instalado, há atualização.
 */
export async function checkForUpdate(): Promise<UpdateInfo | null> {
  const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
    headers: { Accept: 'application/vnd.github+json' },
  });
  if (!res.ok) throw new Error(`GitHub respondeu ${res.status}`);
  const release = await res.json();

  const build = Number(String(release.tag_name ?? '').replace(/^build-/, ''));
  if (!Number.isFinite(build)) return null;

  const asset = (release.assets ?? []).find((a: { name: string }) => a.name.endsWith('.apk'));
  if (!asset) return null;

  if (build <= getVersionInfo().versionCode) return null;
  return {
    build,
    name: release.name ?? `build ${build}`,
    notes: release.body ?? '',
    url: asset.browser_download_url,
  };
}
