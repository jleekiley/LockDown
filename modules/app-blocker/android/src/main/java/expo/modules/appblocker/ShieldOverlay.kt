package expo.modules.appblocker

import android.content.Context
import android.content.Intent
import android.graphics.PixelFormat
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.view.Gravity
import android.view.KeyEvent
import android.view.LayoutInflater
import android.view.View
import android.view.WindowManager
import android.widget.ImageView
import android.widget.TextView

internal object ShieldOverlay {
    private val mainHandler = Handler(Looper.getMainLooper())
    private var overlayView: View? = null

    @Volatile
    var isShowing: Boolean = false
        private set

    fun show(context: Context, packageName: String) {
        val applicationContext = context.applicationContext
        if (!Settings.canDrawOverlays(applicationContext)) {
            return
        }

        mainHandler.post {
            removeOverlay(applicationContext)

            val view = LayoutInflater.from(applicationContext).inflate(R.layout.shield_overlay, null)
            bindOverlayContent(applicationContext, view, packageName)

            val windowType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
            } else {
                @Suppress("DEPRECATION")
                WindowManager.LayoutParams.TYPE_PHONE
            }

            val params = WindowManager.LayoutParams(
                WindowManager.LayoutParams.MATCH_PARENT,
                WindowManager.LayoutParams.MATCH_PARENT,
                windowType,
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or
                    WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON,
                PixelFormat.OPAQUE
            ).apply {
                gravity = Gravity.FILL
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                    layoutInDisplayCutoutMode =
                        WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
                }
            }

            val windowManager =
                applicationContext.getSystemService(Context.WINDOW_SERVICE) as WindowManager
            windowManager.addView(view, params)
            view.requestFocus()
            overlayView = view
            isShowing = true
        }
    }

    fun dismiss(context: Context) {
        val applicationContext = context.applicationContext
        mainHandler.post {
            removeOverlay(applicationContext)
        }
    }

    private fun bindOverlayContent(context: Context, view: View, packageName: String) {
        val pm = context.packageManager
        val appName = try {
            val appInfo = pm.getApplicationInfo(packageName, 0)
            pm.getApplicationLabel(appInfo).toString()
        } catch (e: Exception) {
            packageName
        }

        val iconView = view.findViewById<ImageView>(R.id.shield_icon)
        try {
            iconView.setImageDrawable(pm.getApplicationIcon(packageName))
        } catch (e: Exception) {
            iconView.setImageResource(android.R.drawable.ic_lock_lock)
        }

        val messageView = view.findViewById<TextView>(R.id.shield_message)
        messageView.text = "You blocked $appName to stay focused."

        val homeButton = view.findViewById<View>(R.id.shield_home_button)
        homeButton.setOnClickListener {
            exitOverlay(context) {
                val homeIntent = Intent(Intent.ACTION_MAIN).apply {
                    addCategory(Intent.CATEGORY_HOME)
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                context.startActivity(homeIntent)
            }
        }

        val openAppButton = view.findViewById<View>(R.id.shield_open_app_button)
        openAppButton.setOnClickListener {
            exitOverlay(context) {
                pm.getLaunchIntentForPackage(context.packageName)?.let { launchIntent ->
                    launchIntent.addFlags(
                        Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
                    )
                    context.startActivity(launchIntent)
                }
            }
        }

        view.setOnKeyListener { _, keyCode, event ->
            if (keyCode == KeyEvent.KEYCODE_BACK && event.action == KeyEvent.ACTION_UP) {
                homeButton.performClick()
                true
            } else {
                false
            }
        }
    }

    private fun exitOverlay(context: Context, navigateAction: () -> Unit) {
        AppBlockerService.clearForegroundPackage()
        try {
            navigateAction()
        } catch (e: Exception) {
            // Ignore navigation errors when exiting overlay
        }
        mainHandler.postDelayed({ removeOverlay(context) }, 150L)
    }

    private fun removeOverlay(context: Context) {
        val existing = overlayView
        if (existing == null) {
            isShowing = false
            return
        }

        overlayView = null
        isShowing = false

        val windowManager = context.getSystemService(Context.WINDOW_SERVICE) as WindowManager
        try {
            windowManager.removeViewImmediate(existing)
        } catch (e: Exception) {
            // View was already detached
        }
    }
}
