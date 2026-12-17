import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { SystemState, getSystemState } from '../../modules/cora-launcher';

/** Estado do sistema (brilho, volume, Wi-Fi…). Atualiza ao voltar ao app e, com `live`, a cada 2 s (teclas de volume). */
export function useSystem(live = false) {
  const [state, setState] = useState<SystemState>(() => getSystemState());
  const refresh = useCallback(() => setState(getSystemState()), []);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    const id = live ? setInterval(refresh, 2000) : undefined;
    if (live) refresh();
    return () => {
      sub.remove();
      if (id) clearInterval(id);
    };
  }, [live, refresh]);
  return { state, refresh };
}
