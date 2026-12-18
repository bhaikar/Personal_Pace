package com.personal.pace

import android.content.Context
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.plugin.WebView
import java.io.File

// The plugin watchdog handles a live WebView. A hard process death needs a
// durable checkpoint before Capacitor selects the WebView directory on restart.
@CapacitorPlugin(name = "PaceUpdates")
class PaceUpdates : Plugin() {
    companion object {
        private const val TRIAL = "paceTrialPath"
        private const val PREVIOUS = "pacePreviousPath"
        private var cold = true
        private fun prefs(context: Context) =
            context.getSharedPreferences(WebView.WEBVIEW_PREFS_NAME, Context.MODE_PRIVATE)

        fun recover(context: Context, fromWidget: Boolean) {
            if (!cold) return
            if (fromWidget) cold = false
            val store = prefs(context)
            val trial = store.getString(TRIAL, null) ?: return
            val edit = store.edit().remove(TRIAL).remove(PREVIOUS)
            if (store.getString(WebView.CAP_SERVER_PATH, "") == trial) {
                val saved = File(store.getString(PREVIOUS, "") ?: "")
                val valid = saved.parentFile == File(context.filesDir, "versions") &&
                    File(saved, "index.html").isFile
                edit.putString(WebView.CAP_SERVER_PATH, if (valid) saved.path else "public")
            }
            edit.commit()
        }
    }

    @PluginMethod
    fun info(call: PluginCall) {
        val result = JSObject()
        result.put("cold", cold)
        cold = false
        result.put("manifestKey", config.getString("manifestKey", ""))
        call.resolve(result)
    }

    @PluginMethod
    fun arm(call: PluginCall) {
        val id = call.getString("id")
        if (id == null || !id.matches(Regex("[a-zA-Z0-9_-]+"))) {
            call.reject("Invalid bundle")
            return
        }
        val store = prefs(context)
        val trial = File(context.filesDir, "versions/$id")
        if (!File(trial, "index.html").isFile || !store.edit()
                .putString(PREVIOUS, store.getString(WebView.CAP_SERVER_PATH, "public"))
                .putString(TRIAL, trial.path).commit()) {
            call.reject("Cannot stage update")
            return
        }
        call.resolve()
    }

    @PluginMethod
    fun confirmed(call: PluginCall) {
        if (prefs(context).edit().remove(TRIAL).remove(PREVIOUS).commit()) call.resolve()
        else call.reject("Cannot confirm update")
    }
}
