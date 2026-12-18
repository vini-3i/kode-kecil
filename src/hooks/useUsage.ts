import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { UsageEntry, getUsage, hasUsageAccess } from '../../modules/cora-launcher';

/** Tempo de uso de hoje por app. Vazio até o usuário conceder o "Acesso ao uso". */
export function useUsage(active: boolean) {
  const [access, setAccess] = useState(() => hasUsageAccess());
  const [usage, setUsage] = useState<UsageEntry[]>([]);
  useEffect(() => {
    if (!active) return;
    const read = () => {
      const ok = hasUsageAccess();
      setAccess(ok);
      setUsage(ok ? getUsage() : []);
    };
    read();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && read());
    const id = setInterval(read, 15000);
    return () => {
      sub.remove();
      clearInterval(id);
    };
  }, [active]);
  return { access, usage };
}

export const fmtDuration = (ms: number) => {
  const m = Math.round(ms / 60000);
  if (m < 1) return '<1 min';
  return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60 ? `${m % 60} min` : ''}`.trim() : `${m} min`;
};
