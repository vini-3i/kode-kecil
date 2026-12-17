import { useEffect, useState } from 'react';
import { InstalledApp, getInstalledApps } from '../../modules/cora-launcher';

export function useApps() {
  const [apps, setApps] = useState<InstalledApp[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getInstalledApps()
      .then(setApps)
      .finally(() => setLoading(false));
  }, []);

  return { apps, loading };
}
