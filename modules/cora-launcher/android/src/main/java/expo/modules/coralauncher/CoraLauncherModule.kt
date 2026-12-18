package expo.modules.coralauncher

import android.app.Notification
import android.app.ActivityManager
import android.app.AppOpsManager
import android.app.usage.UsageStatsManager
import android.content.pm.ApplicationInfo
import android.content.pm.PackageInfo
import android.os.Process
import java.util.Calendar
import android.app.NotificationManager
import android.bluetooth.BluetoothManager
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.IntentFilter
import android.media.MediaMetadata
import android.media.session.MediaController
import android.media.session.MediaSessionManager
import android.media.session.PlaybackState
import android.os.BatteryManager
import android.os.Environment
import android.os.StatFs
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.drawable.Drawable
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraManager
import android.media.AudioManager
import android.net.Uri
import android.net.wifi.WifiManager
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
  @Volatile private var torchOn = false
  private var immersiveWanted: Boolean? = null
  private var pkgReceiver: BroadcastReceiver? = null
  private val context get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("CoraLauncher")
    Events("onNotificationsChanged", "onDownloadProgress", "onPackagesChanged")

    OnCreate {
      appContext.reactContext?.let { CoraCrash.beginBoot(it) }
      CoraNotificationService.onChange = { sendEvent("onNotificationsChanged", mapOf<String, Any?>()) }
      // instalou, atualizou ou removeu um app: avisa o JS para atualizar a lista
      try {
        val ctx = appContext.reactContext
        if (ctx != null && pkgReceiver == null) {
          val filter = IntentFilter().apply {
            addAction(Intent.ACTION_PACKAGE_ADDED)
            addAction(Intent.ACTION_PACKAGE_REMOVED)
            addAction(Intent.ACTION_PACKAGE_REPLACED)
            addDataScheme("package")
          }
          val receiver = object : BroadcastReceiver() {
            override fun onReceive(c: Context?, i: Intent?) { sendEvent("onPackagesChanged", mapOf<String, Any?>()) }
          }
          pkgReceiver = receiver
          if (Build.VERSION.SDK_INT >= 33) ctx.registerReceiver(receiver, filter, Context.RECEIVER_EXPORTED)
          else ctx.registerReceiver(receiver, filter)
        }
      } catch (e: Exception) { /* sem receiver: a lista só atualiza ao reabrir */ }
      // acompanha a lanterna (ela também pode ser ligada por outros apps)
      try {
        val cm = appContext.reactContext?.getSystemService(Context.CAMERA_SERVICE) as? CameraManager
        cm?.registerTorchCallback(object : CameraManager.TorchCallback() {
          override fun onTorchModeChanged(cameraId: String, enabled: Boolean) { torchOn = enabled }
        }, null)
      } catch (e: Exception) { /* sem câmera/lanterna */ }
    }
    OnDestroy {
      CoraNotificationService.onChange = null
      try { pkgReceiver?.let { context.unregisterReceiver(it) } } catch (e: Exception) { /* já removido */ }
      pkgReceiver = null
    }

    // A tela cheia precisa ser reaplicada sempre que a Activity volta ao primeiro plano.
    OnActivityEntersForeground { applyImmersive() }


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

    // ---------- Controles do sistema (brilho, volume, lanterna, rotação) ----------
    Function("getSystemState") {
      val am = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
      fun vol(stream: Int) = mapOf("value" to am.getStreamVolume(stream), "max" to am.getStreamMaxVolume(stream))
      val cr = context.contentResolver
      val bright = try { Settings.System.getInt(cr, Settings.System.SCREEN_BRIGHTNESS) } catch (e: Exception) { 128 }
      val rotate = try { Settings.System.getInt(cr, Settings.System.ACCELEROMETER_ROTATION) == 1 } catch (e: Exception) { true }
      val wifi = try { (context.applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager).isWifiEnabled } catch (e: Exception) { false }
      val bt = try { (context.getSystemService(Context.BLUETOOTH_SERVICE) as BluetoothManager).adapter?.isEnabled == true } catch (e: Exception) { false }
      mapOf(
        "brightness" to bright / 255.0,
        "music" to vol(AudioManager.STREAM_MUSIC),
        "ring" to vol(AudioManager.STREAM_RING),
        "alarm" to vol(AudioManager.STREAM_ALARM),
        "wifi" to wifi,
        "bluetooth" to bt,
        "torch" to torchOn,
        "autoRotate" to rotate,
        "canWrite" to Settings.System.canWrite(context),
        "autoBrightness" to (try { Settings.System.getInt(cr, Settings.System.SCREEN_BRIGHTNESS_MODE) == Settings.System.SCREEN_BRIGHTNESS_MODE_AUTOMATIC } catch (e: Exception) { false }),
        "screenTimeout" to (try { Settings.System.getInt(cr, Settings.System.SCREEN_OFF_TIMEOUT) } catch (e: Exception) { 60000 }),
        "ringerMode" to am.ringerMode,
        "dnd" to ((context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).currentInterruptionFilter.let { it != NotificationManager.INTERRUPTION_FILTER_ALL && it != NotificationManager.INTERRUPTION_FILTER_UNKNOWN }),
        "dndAccess" to (context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).isNotificationPolicyAccessGranted
      )
    }

    // Brilho e rotação exigem a permissão "Modificar configurações do sistema" (concedida pelo usuário).
    Function("setBrightness") { value: Double ->
      if (!Settings.System.canWrite(context)) return@Function "needs_permission"
      val cr = context.contentResolver
      Settings.System.putInt(cr, Settings.System.SCREEN_BRIGHTNESS_MODE, Settings.System.SCREEN_BRIGHTNESS_MODE_MANUAL)
      Settings.System.putInt(cr, Settings.System.SCREEN_BRIGHTNESS, (value * 255).toInt().coerceIn(5, 255))
      "ok"
    }

    Function("setAutoRotate") { on: Boolean ->
      if (!Settings.System.canWrite(context)) return@Function "needs_permission"
      Settings.System.putInt(context.contentResolver, Settings.System.ACCELEROMETER_ROTATION, if (on) 1 else 0)
      "ok"
    }

    Function("openWriteSettings") {
      try {
        context.startActivity(
          Intent(Settings.ACTION_MANAGE_WRITE_SETTINGS, Uri.parse("package:" + context.packageName)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        )
        true
      } catch (e: Exception) {
        false
      }
    }

    Function("setVolume") { stream: String, value: Int ->
      val type = when (stream) {
        "ring" -> AudioManager.STREAM_RING
        "alarm" -> AudioManager.STREAM_ALARM
        else -> AudioManager.STREAM_MUSIC
      }
      try {
        val am = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
        am.setStreamVolume(type, value.coerceIn(0, am.getStreamMaxVolume(type)), 0)
        true
      } catch (e: Exception) { // ex.: modo Não perturbe bloqueia o volume do toque
        false
      }
    }

    Function("setTorch") { on: Boolean ->
      try {
        val cm = context.getSystemService(Context.CAMERA_SERVICE) as CameraManager
        val id = cm.cameraIdList.firstOrNull { cm.getCameraCharacteristics(it).get(CameraCharacteristics.FLASH_INFO_AVAILABLE) == true }
          ?: return@Function false
        cm.setTorchMode(id, on)
        torchOn = on
        true
      } catch (e: Exception) {
        false
      }
    }

    // Painéis do próprio Android (aparecem como uma folha sobre o Cora, com os botões de ligar/desligar).
    Function("openPanel") { name: String ->
      val action = if (Build.VERSION.SDK_INT >= 29) {
        when (name) {
          "wifi" -> Settings.Panel.ACTION_WIFI
          "internet" -> Settings.Panel.ACTION_INTERNET_CONNECTIVITY
          "volume" -> Settings.Panel.ACTION_VOLUME
          "nfc" -> Settings.Panel.ACTION_NFC
          else -> null
        }
      } else null
      if (action == null) return@Function false
      try {
        context.startActivity(Intent(action).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        true
      } catch (e: Exception) {
        false
      }
    }

    Function("setAutoBrightness") { on: Boolean ->
      if (!Settings.System.canWrite(context)) return@Function "needs_permission"
      Settings.System.putInt(
        context.contentResolver, Settings.System.SCREEN_BRIGHTNESS_MODE,
        if (on) Settings.System.SCREEN_BRIGHTNESS_MODE_AUTOMATIC else Settings.System.SCREEN_BRIGHTNESS_MODE_MANUAL
      )
      "ok"
    }

    Function("setScreenTimeout") { ms: Int ->
      if (!Settings.System.canWrite(context)) return@Function "needs_permission"
      Settings.System.putInt(context.contentResolver, Settings.System.SCREEN_OFF_TIMEOUT, ms.coerceIn(15000, 1800000))
      "ok"
    }

    // 0 = silencioso, 1 = vibrar, 2 = normal
    Function("setRingerMode") { mode: Int ->
      try {
        val am = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
        am.ringerMode = mode.coerceIn(0, 2)
        "ok"
      } catch (e: SecurityException) { // silenciar exige acesso ao Não perturbe
        "needs_dnd_access"
      }
    }

    Function("setDnd") { on: Boolean ->
      val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      if (!nm.isNotificationPolicyAccessGranted) return@Function "needs_permission"
      nm.setInterruptionFilter(if (on) NotificationManager.INTERRUPTION_FILTER_PRIORITY else NotificationManager.INTERRUPTION_FILTER_ALL)
      "ok"
    }

    Function("openDndAccess") {
      try {
        context.startActivity(Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        true
      } catch (e: Exception) {
        false
      }
    }

    // ---------- Detalhes de um app (a tela "Informações do app" do Android, dentro do Cora) ----------
    Function("getAppDetails") { pkg: String ->
      try {
        val pm = context.packageManager
        @Suppress("DEPRECATION")
        val pi = pm.getPackageInfo(pkg, PackageManager.GET_PERMISSIONS)
        val ai = pi.applicationInfo ?: return@Function null
        val granted = mutableListOf<String>()
        pi.requestedPermissions?.forEachIndexed { i, name ->
          val flag = pi.requestedPermissionsFlags?.getOrNull(i) ?: 0
          if (flag and PackageInfo.REQUESTED_PERMISSION_GRANTED != 0) granted.add(name)
        }
        val installer = try {
          if (Build.VERSION.SDK_INT >= 30) pm.getInstallSourceInfo(pkg).installingPackageName
          else pm.getInstallerPackageName(pkg)
        } catch (e: Exception) { null }
        mapOf<String, Any?>(
          "versionName" to (pi.versionName ?: ""),
          "versionCode" to (if (Build.VERSION.SDK_INT >= 28) pi.longVersionCode.toDouble() else pi.versionCode.toDouble()),
          "firstInstall" to pi.firstInstallTime.toDouble(),
          "lastUpdate" to pi.lastUpdateTime.toDouble(),
          "apkSize" to File(ai.sourceDir).length().toDouble(),
          "installer" to (installer ?: ""),
          "targetSdk" to ai.targetSdkVersion,
          "system" to ((ai.flags and ApplicationInfo.FLAG_SYSTEM) != 0),
          "enabled" to ai.enabled,
          "permissions" to granted,
          "requested" to (pi.requestedPermissions?.size ?: 0)
        )
      } catch (e: Exception) {
        null
      }
    }

    Function("openAppNotificationSettings") { pkg: String ->
      try {
        context.startActivity(
          Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, pkg).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        )
        true
      } catch (e: Exception) {
        false
      }
    }

    // ---------- Tempo de uso (precisa do acesso "Uso do dispositivo", concedido pelo usuário) ----------
    Function("hasUsageAccess") {
      try {
        val ops = context.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
        val mode = if (Build.VERSION.SDK_INT >= 29) ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName)
        else ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName)
        mode == AppOpsManager.MODE_ALLOWED
      } catch (e: Exception) {
        false
      }
    }

    Function("openUsageAccess") {
      try {
        context.startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        true
      } catch (e: Exception) {
        false
      }
    }

    // Tempo em primeiro plano de cada app desde a meia-noite.
    Function("getUsage") {
      try {
        val usm = context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
        val start = Calendar.getInstance().apply {
          set(Calendar.HOUR_OF_DAY, 0); set(Calendar.MINUTE, 0); set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
        }.timeInMillis
        usm.queryAndAggregateUsageStats(start, System.currentTimeMillis()).values
          .filter { it.totalTimeInForeground > 0 && it.packageName != context.packageName }
          .sortedByDescending { it.totalTimeInForeground }
          .take(40)
          .map { mapOf("packageName" to it.packageName, "ms" to it.totalTimeInForeground.toDouble(), "last" to it.lastTimeUsed.toDouble()) }
      } catch (e: Exception) {
        emptyList<Map<String, Any>>()
      }
    }

    // ---------- Informações do sistema (sem permissões) ----------
    Function("getSystemInfo") {
      val bat = context.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
      val plugged = bat?.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) ?: 0
      val health = when (bat?.getIntExtra(BatteryManager.EXTRA_HEALTH, 0)) {
        BatteryManager.BATTERY_HEALTH_GOOD -> "Boa"
        BatteryManager.BATTERY_HEALTH_OVERHEAT -> "Superaquecida"
        BatteryManager.BATTERY_HEALTH_DEAD -> "Ruim"
        BatteryManager.BATTERY_HEALTH_COLD -> "Fria"
        BatteryManager.BATTERY_HEALTH_OVER_VOLTAGE -> "Sobretensão"
        else -> "Desconhecida"
      }
      val stat = StatFs(Environment.getDataDirectory().path)
      val mem = ActivityManager.MemoryInfo()
      (context.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager).getMemoryInfo(mem)
      mapOf(
        "batteryLevel" to (bat?.let { it.getIntExtra(BatteryManager.EXTRA_LEVEL, 0) * 100.0 / it.getIntExtra(BatteryManager.EXTRA_SCALE, 100) } ?: 0.0),
        "charging" to (plugged != 0),
        "plugged" to when (plugged) {
          BatteryManager.BATTERY_PLUGGED_AC -> "Carregador"
          BatteryManager.BATTERY_PLUGGED_USB -> "USB"
          BatteryManager.BATTERY_PLUGGED_WIRELESS -> "Sem fio"
          else -> ""
        },
        "temperature" to ((bat?.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, 0) ?: 0) / 10.0),
        "voltage" to ((bat?.getIntExtra(BatteryManager.EXTRA_VOLTAGE, 0) ?: 0) / 1000.0),
        "health" to health,
        "storageTotal" to stat.totalBytes.toDouble(),
        "storageFree" to stat.availableBytes.toDouble(),
        "memTotal" to mem.totalMem.toDouble(),
        "memFree" to mem.availMem.toDouble(),
        "model" to "${Build.MANUFACTURER} ${Build.MODEL}",
        "android" to Build.VERSION.RELEASE,
        "sdk" to Build.VERSION.SDK_INT,
        "patch" to (Build.VERSION.SECURITY_PATCH ?: "")
      )
    }

    // ---------- Mídia (usa o acesso a notificações já concedido ao Cora) ----------
    Function("getMedia") {
      val c = activeController() ?: return@Function null
      val md = c.metadata
      mapOf(
        "packageName" to c.packageName,
        "title" to (md?.getString(MediaMetadata.METADATA_KEY_TITLE) ?: ""),
        "artist" to (md?.getString(MediaMetadata.METADATA_KEY_ARTIST) ?: md?.getString(MediaMetadata.METADATA_KEY_ALBUM_ARTIST) ?: ""),
        "playing" to (c.playbackState?.state == PlaybackState.STATE_PLAYING)
      )
    }

    Function("mediaControl") { action: String ->
      val c = activeController() ?: return@Function false
      when (action) {
        "play" -> c.transportControls.play()
        "pause" -> c.transportControls.pause()
        "next" -> c.transportControls.skipToNext()
        "previous" -> c.transportControls.skipToPrevious()
        else -> return@Function false
      }
      true
    }

    // ---------- Tela cheia (esconde barra de status e de navegação do sistema) ----------
    Function("setImmersive") { enabled: Boolean ->
      immersiveWanted = enabled
      applyImmersive()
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
      val code = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) info.longVersionCode else info.versionCode.toLong()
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

  private fun activeController(): MediaController? = try {
    val msm = context.getSystemService(Context.MEDIA_SESSION_SERVICE) as MediaSessionManager
    val sessions = msm.getActiveSessions(ComponentName(context, CoraNotificationService::class.java))
    sessions.firstOrNull { it.playbackState?.state == PlaybackState.STATE_PLAYING } ?: sessions.firstOrNull()
  } catch (e: Exception) { // sem acesso a notificações
    null
  }

  /** Aplica a tela cheia (ou desfaz). Seguro de chamar antes da Activity existir: reaplica ao voltar ao primeiro plano. */
  private fun applyImmersive() {
    val enabled = immersiveWanted ?: return
    val activity = appContext.currentActivity ?: return
    activity.runOnUiThread {
      try {
        val window = activity.window
        WindowCompat.setDecorFitsSystemWindows(window, false)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
          window.attributes.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
        }
        val controller = WindowCompat.getInsetsController(window, window.decorView)
        if (enabled) {
          controller.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
          controller.hide(WindowInsetsCompat.Type.systemBars())
        } else {
          controller.show(WindowInsetsCompat.Type.systemBars())
        }
      } catch (e: Exception) { /* janela ainda não pronta */ }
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
