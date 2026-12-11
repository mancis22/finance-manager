package com.pfm.app.notifications

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.ActivityCompat
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.pfm.app.data.FinanceRepository
import com.pfm.app.model.FinanceEngine
import java.util.concurrent.TimeUnit

class DueReminderWorker(
    appContext: Context,
    params: WorkerParameters
) : CoroutineWorker(appContext, params) {

    override suspend fun doWork(): Result {
        val repo = FinanceRepository(applicationContext)
        val db = repo.loadDatabase()
        val enabled = db.Profiles.firstOrNull()?.h3_notifications_enabled ?: true
        if (!enabled) return Result.success()

        val alerts = FinanceEngine.buildH3DueAlerts(db)
        if (alerts.isEmpty()) return Result.success()

        dispatchNotification(applicationContext, alerts.size, alerts.take(3).joinToString("\n") {
            "• [${it.badge}] ${it.title}"
        })
        return Result.success()
    }

    companion object {
        const val CHANNEL_ID = "pfm_h3_reminders"
        private const val WORK_NAME = "pfm_daily_h3_reminder"

        fun createChannel(context: Context) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val channel = NotificationChannel(
                    CHANNEL_ID,
                    "Pengingat Jatuh Tempo H-3",
                    NotificationManager.IMPORTANCE_HIGH
                ).apply {
                    description = "Notifikasi tagihan berulang, utang, piutang, dan agenda keuangan H-3."
                }
                val mgr = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
                mgr.createNotificationChannel(channel)
            }
        }

        fun scheduleDaily(context: Context) {
            val req = PeriodicWorkRequestBuilder<DueReminderWorker>(12, TimeUnit.HOURS).build()
            WorkManager.getInstance(context).enqueueUniquePeriodicWork(
                WORK_NAME,
                ExistingPeriodicWorkPolicy.KEEP,
                req
            )
        }

        fun dispatchNotification(context: Context, count: Int, body: String) {
            createChannel(context)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                val granted = ActivityCompat.checkSelfPermission(
                    context,
                    Manifest.permission.POST_NOTIFICATIONS
                ) == PackageManager.PERMISSION_GRANTED
                if (!granted) return
            }

            val notif = NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(android.R.drawable.ic_dialog_info)
                .setContentTitle("Pengingat Keuangan H-3 ($count)")
                .setContentText(body.lines().firstOrNull() ?: "Ada tagihan mendekati jatuh tempo")
                .setStyle(NotificationCompat.BigTextStyle().bigText(body))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setAutoCancel(true)
                .build()

            NotificationManagerCompat.from(context).notify(2026, notif)
        }
    }
}
