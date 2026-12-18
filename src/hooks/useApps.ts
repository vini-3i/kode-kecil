import { useCallback, useEffect, useRef, useState } from 'react';
import { InstalledApp, getInstalledApps, onPackagesChanged } from '../../modules/cora-launcher';

/** Lista de apps instalados; atualiza sozinha quando um app é instalado, atualizado ou removido. */
export function useApps() {
  const [apps, setApps] = useState<InstalledApp[]>([]);
  const [loading, setLoading] = useState(true);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const load = useCallback(() => {
    getInstalledApps()
      .then(setApps)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
    // vários avisos seguidos (instalação gera 2-3) viram uma única recarga
    const off = onPackagesChanged(() => {
      clearTimeout(timer.current);
      timer.current = setTimeout(load, 700);
    });
    return () => {
      off();
      clearTimeout(timer.current);
    };
  }, [load]);

  return { apps, loading, reload: load };
}
