package expo.modules.appblocker

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class AppBlockerModule : Module() {
    override fun definition() = ModuleDefinition {
        Name("AppBlocker")

        Function("hasUsagePermission") {
            val context = appContext.reactContext ?: return@Function false
            AppBlockerService.hasUsagePermission(context)
        }

        Function("requestUsagePermission") {
            appContext.reactContext?.let { context ->
                openSettingsScreen(context, Settings.ACTION_USAGE_ACCESS_SETTINGS)
            }
        }

        Function("hasOverlayPermission") {
            val context = appContext.reactContext ?: return@Function false
            Settings.canDrawOverlays(context)
        }

        Function("requestOverlayPermission") {
            appContext.reactContext?.let { context ->
                openSettingsScreen(context, Settings.ACTION_MANAGE_OVERLAY_PERMISSION)
            }
        }

        Function("setBlockedApps") { packageNames: List<String> ->
            appContext.reactContext?.let { context ->
                AppBlockerService.setBlockedApps(context, packageNames)
            }
        }

        Function("startLockdown") {
            appContext.reactContext?.let { context ->
                if (AppBlockerService.hasUsagePermission(context) &&
                                Settings.canDrawOverlays(context)
                ) {
                    AppBlockerService.start(context)
                }
            }
        }

        Function("stopLockdown") {
            appContext.reactContext?.let { context -> AppBlockerService.stop(context) }
        }

        Function("isLockdownActive") { AppBlockerService.isRunning }

        // iOS-specific functions
        Function("hasFamilyControlsPermission") { false }
        AsyncFunction("requestFamilyControlsPermission") { false }
        Function("getSelectedItemsSummary") {
            mapOf(
                    "appCount" to 0,
                    "categoryCount" to 0,
                    "domainCount" to 0
            )
        }
        AsyncFunction("presentAppPicker") {
            mapOf(
                    "appCount" to 0,
                    "categoryCount" to 0,
                    "domainCount" to 0
            )
        }

        AsyncFunction("getInstalledApps") {
            val context =
                    appContext.reactContext ?: return@AsyncFunction emptyList<Map<String, String>>()
            val pm = context.packageManager

            val launcherIntent =
                    Intent(Intent.ACTION_MAIN, null).apply { addCategory(Intent.CATEGORY_LAUNCHER) }

            val resolveInfos =
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                        pm.queryIntentActivities(
                                launcherIntent,
                                PackageManager.ResolveInfoFlags.of(0L)
                        )
                    } else {
                        @Suppress("DEPRECATION") pm.queryIntentActivities(launcherIntent, 0)
                    }

            val seenPackages = HashSet<String>()
            resolveInfos
                    .mapNotNull { resolveInfo ->
                        val packageName =
                                resolveInfo.activityInfo?.packageName ?: return@mapNotNull null
                        if (packageName == context.packageName || !seenPackages.add(packageName)) {
                            return@mapNotNull null
                        }
                        val appName = resolveInfo.loadLabel(pm)?.toString() ?: packageName
                        mapOf("packageName" to packageName, "appName" to appName)
                    }
                    .sortedBy { it["appName"]?.lowercase() }
        }
    }

    private fun openSettingsScreen(context: Context, action: String) {
        val packageIntent =
                Intent(action, Uri.parse("package:${context.packageName}")).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
        try {
            context.startActivity(packageIntent)
        } catch (e: Exception) {
            val fallbackIntent = Intent(action).apply { addFlags(Intent.FLAG_ACTIVITY_NEW_TASK) }
            context.startActivity(fallbackIntent)
        }
    }
}
