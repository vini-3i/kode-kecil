import { createContext, useMemo } from 'react';
import { CoraNotification } from '../../modules/cora-launcher';

/** Quantidade de notificações por app (para os selos nos ícones). */
export const BadgeContext = createContext<Record<string, number>>({});

export function useBadgeCounts(items: CoraNotification[]) {
  return useMemo(() => {
    const out: Record<string, number> = {};
    for (const n of items) out[n.packageName] = (out[n.packageName] ?? 0) + 1;
    return out;
  }, [items]);
}
