package expo.modules.coralauncher

import android.content.Context
import android.util.Log
import java.io.File
import java.util.Date

/**
 * Registro de falhas: grava o erro fatal em arquivo para o app mostrar o relatório
 * na próxima abertura (em vez de só "fechar sozinho").
 */
object CoraCrash {
  private fun crashFile(ctx: Context) = File(ctx.filesDir, "cora-crash.txt")
  private fun prevFile(ctx: Context) = File(ctx.filesDir, "cora-crash-prev.txt")
  private fun bootFile(ctx: Context) = File(ctx.filesDir, "cora-boot.txt")

  /** Instala o handler de exceções o mais cedo possível (chamado pelo ContentProvider). */
  fun install(ctx: Context) {
    val previous = Thread.getDefaultUncaughtExceptionHandler()
    Thread.setDefaultUncaughtExceptionHandler { thread, error ->
      try {
        crashFile(ctx).writeText(
          "Data: ${Date()}\nThread: ${thread.name}\n\n${Log.getStackTraceString(error)}"
        )
      } catch (_: Throwable) {
      }
      previous?.uncaughtException(thread, error)
    }
  }

  /** Marca que a interface começou a abrir. Se o marcador ainda existir na próxima vez, o app caiu no meio. */
  fun beginBoot(ctx: Context) {
    try {
      if (bootFile(ctx).exists() && !crashFile(ctx).exists()) {
        crashFile(ctx).writeText(
          "O app fechou durante a abertura anterior sem registrar erro Java.\n" +
            "Provável falha nativa (biblioteca de animação, desfoque ou memória)."
        )
      }
      bootFile(ctx).writeText(System.currentTimeMillis().toString())
    } catch (_: Throwable) {
    }
  }

  fun bootOk(ctx: Context) {
    try { bootFile(ctx).delete() } catch (_: Throwable) {}
  }

  fun pending(ctx: Context): String? =
    try { crashFile(ctx).takeIf { it.exists() }?.readText() } catch (_: Throwable) { null }

  /** Move o relatório atual para "anterior" (continua visível em Ajustes → Diagnóstico). */
  fun clearPending(ctx: Context) {
    try {
      val f = crashFile(ctx)
      if (f.exists()) {
        f.copyTo(prevFile(ctx), overwrite = true)
        f.delete()
      }
    } catch (_: Throwable) {
    }
  }

  fun previous(ctx: Context): String? =
    try { prevFile(ctx).takeIf { it.exists() }?.readText() } catch (_: Throwable) { null }
}
