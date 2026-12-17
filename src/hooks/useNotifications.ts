import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { CoraNotification, getNotifications, isNotificationAccessGranted, onNotificationsChanged } from '../../modules/cora-launcher';

/** Notificações do sistema, atualizadas em tempo real (precisa do acesso a notificações). */
export function useNotifications() {
  const [items, setItems] = useState<CoraNotification[]>([]);
  const [granted, setGranted] = useState(false);

  const refresh = useCallback(async () => {
    setGranted(isNotificationAccessGranted());
    try {
      setItems(await getNotifications());
    } catch {
      setItems([]);
    }
  }, []);

  useEffect(() => {
    refresh();
    const off = onNotificationsChanged(refresh);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => {
      off();
      sub.remove();
    };
  }, [refresh]);

  return { items, granted, refresh };
}
