package expo.modules.coralauncher

import android.app.Notification
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.drawable.Drawable
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.util.Base64
import android.view.WindowManager
import androidx.core.content.FileProvider
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.ByteArrayOutputStream
import java.io.File
import java.net.HttpURLConnection
import java.net.URL

class CoraLauncherModule : Module() {
  private val context get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("CoraLauncher")
    Events("onNotificationsChanged", "onDownloadProgress")

    OnCreate {
      appContext.reactContext?.let { CoraCrash.beginBoot(it) }
      CoraNotificationService.onChange = { sendEvent("onNotificationsChanged", mapOf<String, Any?>()) }
    }
    OnDestroy {
      CoraNotificationService.onChange = null
    }

    // ---------- Relatório de falhas ----------
    Function("getPendingCrash") { CoraCrash.pending(context) }
    Function("clearPendingCrash") { CoraCrash.clearPending(context) }
    Function("getPreviousCrash") { CoraCrash.previous(context) }
    Function("markBootOk") { CoraCrash.bootOk(context) }

    // ---------- Apps ----------
    AsyncFunction("getInstalledApps") {
      val pm = context.packageManager
      val intent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
      pm.queryIntentActivities(intent, 0)
        .filter { it.activityInfo.packageName != context.packageName }
        .map {
          mapOf(
            "packageName" to it.activityInfo.packageName,
            "label" to it.loadLabel(pm).toString(),
            "icon" to drawableToBase64(it.loadIcon(pm))
          )
        }
        .sortedBy { (it["label"] as String).lowercase() }
    }

    Function("launchApp") { packageName: String ->
      val intent = context.packageManager.getLaunchIntentForPackage(packageName)
        ?: return@Function false
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(intent)
      true
    }

    Function("openAppInfo") { packageName: String ->
      val intent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName"))
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(intent)
    }

    Function("uninstallApp") { packageName: String ->
      val intent = Intent(Intent.ACTION_DELETE, Uri.parse("package:$packageName"))
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(intent)
    }

    Function("openSystemSettings") { action: String ->
      val intent = Intent(action).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      try {
        context.startActivity(intent)
        true
      } catch (e: Exception) {
        false
      }
    }

    // ---------- Tela inicial padrão ----------
    Function("isDefaultLauncher") {
      val intent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
      val res = context.packageManager.resolveActivity(intent, PackageManager.MATCH_DEFAULT_ONLY)
      res?.activityInfo?.packageName == context.packageName
    }

    Function("openHomeSettings") {
      try {
        context.startActivity(Intent(Settings.ACTION_HOME_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        true
      } catch (e: Exception) {
        false
      }
    }

    // ---------- Tela cheia (esconde barra de status e de navegação do sistema) ----------
    Function("setImmersive") { enabled: Boolean ->
      val activity = appContext.currentActivity ?: return@Function
      activity.runOnUiThread {
        val window = activity.window
        WindowCompat.setDecorFitsSystemWindows(window, false)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
          window.attributes.layoutInDisplayCutoutMode =
            WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
        }
        val controller = WindowCompat.getInsetsController(window, window.decorView)
        if (enabled) {
          controller.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
          controller.hide(WindowInsetsCompat.Type.systemBars())
        } else {
          controller.show(WindowInsetsCompat.Type.systemBars())
        }
      }
    }

    // ---------- Notificações ----------
    Function("isNotificationAccessGranted") {
      val enabled = Settings.Secure.getString(context.contentResolver, "enabled_notification_listeners")
      enabled?.contains(context.packageName) == true
    }

    Function("openNotificationAccessSettings") {
      val intent = Intent("android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS")
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(intent)
    }

    AsyncFunction("getNotifications") {
      readNotifications()
    }

    Function("dismissNotification") { key: String ->
      CoraNotificationService.instance?.cancelNotification(key)
    }

    Function("clearNotifications") {
      CoraNotificationService.instance?.cancelAllNotifications()
    }

    Function("openNotification") { key: String ->
      val service = CoraNotificationService.instance ?: return@Function false
      try {
        val sbn = service.activeNotifications.firstOrNull { it.key == key } ?: return@Function false
        sbn.notification.contentIntent?.send()
        if ((sbn.notification.flags and Notification.FLAG_AUTO_CANCEL) != 0) {
          service.cancelNotification(key)
        }
        true
      } catch (e: Exception) {
        false
      }
    }

    // ---------- Atualização automática ----------
    Function("getVersionInfo") {
      val info = context.packageManager.getPackageInfo(context.packageName, 0)
      val code = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) info.longVersionCode else @Suppress("DEPRECATION") info.versionCode.toLong()
      mapOf("versionCode" to code.toDouble(), "versionName" to (info.versionName ?: ""))
    }

    // Baixa o APK e abre o instalador do sistema. Retorna "installing" ou "needs_permission".
    AsyncFunction("downloadAndInstall") { url: String ->
      if (!context.packageManager.canRequestPackageInstalls()) {
        val intent = Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:${context.packageName}"))
          .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
        return@AsyncFunction "needs_permission"
      }

      val dir = File(context.cacheDir, "updates").apply { mkdirs() }
      val file = File(dir, "cora-update.apk")
      val conn = URL(url).openConnection() as HttpURLConnection
      conn.instanceFollowRedirects = true
      conn.connectTimeout = 15000
      conn.readTimeout = 30000
      try {
        val total = conn.contentLength.toLong()
        var done = 0L
        var lastPct = -1
        conn.inputStream.use { input ->
          file.outputStream().use { output ->
            val buffer = ByteArray(64 * 1024)
            while (true) {
              val n = input.read(buffer)
              if (n < 0) break
              output.write(buffer, 0, n)
              done += n
              if (total > 0) {
                val pct = (done * 100 / total).toInt()
                if (pct != lastPct) {
                  lastPct = pct
                  sendEvent("onDownloadProgress", mapOf("progress" to pct))
                }
              }
            }
          }
        }
      } finally {
        conn.disconnect()
      }

      val uri = FileProvider.getUriForFile(context, "${context.packageName}.coraupdate", file)
      val install = Intent(Intent.ACTION_VIEW)
        .setDataAndType(uri, "application/vnd.android.package-archive")
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION)
      context.startActivity(install)
      "installing"
    }
  }

  private fun readNotifications(): List<Map<String, Any?>> {
    val service = CoraNotificationService.instance ?: return emptyList()
    val pm = context.packageManager
    return try {
      service.activeNotifications
        .filter {
          it.isClearable &&
            (it.notification.flags and Notification.FLAG_GROUP_SUMMARY) == 0 &&
            it.packageName != context.packageName
        }
        .sortedByDescending { it.postTime }
        .map { sbn ->
          val extras = sbn.notification.extras
          val appName = try {
            pm.getApplicationLabel(pm.getApplicationInfo(sbn.packageName, 0)).toString()
          } catch (e: Exception) {
            sbn.packageName
          }
          mapOf(
            "key" to sbn.key,
            "packageName" to sbn.packageName,
            "appName" to appName,
            "title" to (extras.getCharSequence(Notification.EXTRA_TITLE)?.toString() ?: ""),
            "text" to (extras.getCharSequence(Notification.EXTRA_TEXT)?.toString() ?: ""),
            "time" to sbn.postTime.toDouble()
          )
        }
    } catch (e: Exception) {
      emptyList()
    }
  }

  private fun drawableToBase64(drawable: Drawable, size: Int = 112): String {
    val bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bitmap)
    drawable.setBounds(0, 0, size, size)
    drawable.draw(canvas)
    val out = ByteArrayOutputStream()
    bitmap.compress(Bitmap.CompressFormat.PNG, 100, out)
    return Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
  }
}
