package expo.modules.appblocker

import android.app.AppOpsManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.Process

class AppBlockerService : Service() {
    private val handler = Handler(Looper.getMainLooper())
    private var lastEventTimestamp: Long = 0L

    private val pollRunnable = object : Runnable {
        override fun run() {
            if (!isRunning) {
                stopSelf()
                return
            }
            checkForegroundApp()
            handler.postDelayed(this, POLL_INTERVAL_MS)
        }
    }

    override fun onCreate() {
        super.onCreate()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "LockDown Mode",
                NotificationManager.IMPORTANCE_DEFAULT
            ).apply {
                setSound(null, null)
                enableVibration(false)
            }
            val notificationManager = getSystemService(NotificationManager::class.java)
            notificationManager.createNotificationChannel(channel)
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        startForeground(NOTIFICATION_ID, buildNotification())
        isRunning = true

        if (lastEventTimestamp == 0L) {
            lastEventTimestamp = System.currentTimeMillis() - LOOKBACK_MS
            foregroundPackage = ""
        }

        handler.removeCallbacks(pollRunnable)
        handler.post(pollRunnable)
        return START_STICKY
    }

    override fun onDestroy() {
        isRunning = false
        handler.removeCallbacks(pollRunnable)
        ShieldOverlay.dismiss(this)
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun checkForegroundApp() {
        if (!hasUsagePermission(this)) {
            return
        }

        val endTime = System.currentTimeMillis()
        val startTime = maxOf(lastEventTimestamp - 500L, endTime - LOOKBACK_MS)
        val usageStatsManager =
            getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
        val usageEvents = usageStatsManager.queryEvents(startTime, endTime)
        val event = UsageEvents.Event()

        while (usageEvents.hasNextEvent()) {
            usageEvents.getNextEvent(event)
            if (
                event.eventType == UsageEvents.Event.ACTIVITY_RESUMED &&
                !event.packageName.isNullOrEmpty() &&
                event.timeStamp > lastEventTimestamp
            ) {
                lastEventTimestamp = event.timeStamp
                foregroundPackage = event.packageName
            }
        }

        if (ShieldOverlay.isShowing) {
            return
        }

        val currentPackage = foregroundPackage
        if (currentPackage.isNotEmpty() && currentPackage != packageName) {
            val blockedPackages = getBlockedApps(this)
            if (blockedPackages.contains(currentPackage)) {
                ShieldOverlay.show(this, currentPackage)
            }
        }
    }

    private fun buildNotification(): Notification {
        val launchIntent = packageManager.getLaunchIntentForPackage(packageName)
        val pendingIntent = launchIntent?.let {
            PendingIntent.getActivity(
                this,
                0,
                it,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
        }

        val count = getBlockedApps(this).size
        val subtitle = if (count == 1) {
            "Blocking 1 app"
        } else {
            "Blocking $count apps"
        }
        val icon = if (applicationInfo.icon != 0) {
            applicationInfo.icon
        } else {
            android.R.drawable.ic_lock_lock
        }

        val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Notification.Builder(this, CHANNEL_ID)
        } else {
            @Suppress("DEPRECATION")
            Notification.Builder(this)
        }

        builder
            .setContentTitle("LockDown Mode Active")
            .setContentText(subtitle)
            .setSmallIcon(icon)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setContentIntent(pendingIntent)

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            builder.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE)
        }

        return builder.build()
    }

    companion object {
        private const val PREFS_NAME = "lockdown_app_blocker_prefs"
        private const val KEY_BLOCKED_PACKAGES = "blocked_packages"
        private const val CHANNEL_ID = "lockdown_mode_channel"
        private const val NOTIFICATION_ID = 4201
        private const val POLL_INTERVAL_MS = 75L
        private const val LOOKBACK_MS = 60_000L

        @Volatile
        var isRunning: Boolean = false
            private set

        @Volatile
        private var foregroundPackage: String = ""

        fun clearForegroundPackage() {
            foregroundPackage = ""
        }

        fun hasUsagePermission(context: Context): Boolean {
            val appOps = context.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
            val mode = appOps.checkOpNoThrow(
                AppOpsManager.OPSTR_GET_USAGE_STATS,
                Process.myUid(),
                context.packageName
            )
            return mode == AppOpsManager.MODE_ALLOWED
        }

        fun getBlockedApps(context: Context): Set<String> {
            val prefs = context.applicationContext.getSharedPreferences(
                PREFS_NAME,
                Context.MODE_PRIVATE
            )
            return prefs.getStringSet(KEY_BLOCKED_PACKAGES, emptySet())?.toSet() ?: emptySet()
        }

        fun setBlockedApps(context: Context, packageNames: List<String>) {
            val sanitized = packageNames
                .filter { it.isNotBlank() && it != context.packageName }
                .toSet()

            context.applicationContext
                .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putStringSet(KEY_BLOCKED_PACKAGES, sanitized)
                .apply()

            if (isRunning) {
                start(context)
            }
        }

        fun start(context: Context) {
            isRunning = true
            val intent = Intent(context, AppBlockerService::class.java)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(intent)
            } else {
                context.startService(intent)
            }
        }

        fun stop(context: Context) {
            isRunning = false
            foregroundPackage = ""
            ShieldOverlay.dismiss(context)
            context.stopService(Intent(context, AppBlockerService::class.java))
        }
    }
}
