package com.personal.pace

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import org.json.JSONObject

@CapacitorPlugin(name = "WidgetBridge")
class WidgetBridge : Plugin() {
    companion object {
        private const val STORE = "pace_widgets"
        private const val SNAPSHOT = "snapshot"
        private const val ENTRY = "com.personal.pace.WidgetEntry"

        fun snapshot(context: Context): String? =
            context.getSharedPreferences(STORE, Context.MODE_PRIVATE).getString(SNAPSHOT, null)

        fun isDark(context: Context, snapshot: JSONObject?) = when (snapshot?.optString("theme")) {
            "dark" -> true
            "light" -> false
            else -> context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK ==
                Configuration.UI_MODE_NIGHT_YES
        }

        // A private alias prevents other apps from issuing Start commands.
        fun link(context: Context, route: String): PendingIntent {
            val intent = Intent(route).setClassName(context, ENTRY)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            return PendingIntent.getActivity(context, 0, intent, PendingIntent.FLAG_IMMUTABLE)
        }
    }

    @PluginMethod
    fun pinNotes(call: PluginCall) = pin(call, NotesWidget::class.java)

    @PluginMethod
    fun pinJar(call: PluginCall) = pin(call, CoinJarWidget::class.java)

    @PluginMethod
    fun pinFocus(call: PluginCall) = pin(call, FocusWidget::class.java)

    private fun pin(call: PluginCall, provider: Class<out AppWidgetProvider>) {
        val manager = AppWidgetManager.getInstance(context)
        val component = android.content.ComponentName(context, provider)
        val requested = android.os.Build.VERSION.SDK_INT >= 26 &&
            manager.isRequestPinAppWidgetSupported &&
            manager.requestPinAppWidget(component, null, null)
        call.resolve(JSObject().put("requested", requested))
    }

    @PluginMethod
    fun publish(call: PluginCall) {
        val prefs = context.getSharedPreferences(STORE, Context.MODE_PRIVATE)
        // A null snapshot removes all displayed data on sign-out.
        if (!prefs.edit().putString(SNAPSHOT, call.getString(SNAPSHOT)).commit()) {
            call.reject("Unable to save widget snapshot")
            return
        }
        val manager = AppWidgetManager.getInstance(context)
        for (provider in manager.installedProviders) {
            val component = provider.provider
            if (component.packageName != context.packageName) continue
            val ids = manager.getAppWidgetIds(component)
            if (ids.isNotEmpty()) {
                context.sendBroadcast(Intent(AppWidgetManager.ACTION_APPWIDGET_UPDATE)
                    .setComponent(component).putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids))
            }
        }
        call.resolve()
    }

    override fun load() {
        handleOnNewIntent(activity.intent)
    }

    override fun handleOnNewIntent(intent: Intent) {
        if (intent.component?.className != ENTRY ||
            intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY != 0) return
        val route = intent.action ?: return
        intent.action = null
        notifyListeners("route", JSObject().put("route", route), true)
    }
}
