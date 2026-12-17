package expo.modules.coralauncher

import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

/** Mantém uma referência ao serviço ativo para o módulo consultar as notificações. */
class CoraNotificationService : NotificationListenerService() {
  companion object {
    @Volatile var instance: CoraNotificationService? = null
    @Volatile var onChange: (() -> Unit)? = null
  }

  override fun onListenerConnected() {
    instance = this
    onChange?.invoke()
  }

  override fun onListenerDisconnected() {
    instance = null
    onChange?.invoke()
  }

  override fun onNotificationPosted(sbn: StatusBarNotification?) {
    onChange?.invoke()
  }

  override fun onNotificationRemoved(sbn: StatusBarNotification?) {
    onChange?.invoke()
  }
}
