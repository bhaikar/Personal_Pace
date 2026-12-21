package com.personal.pace

import android.app.NotificationManager
import android.content.ComponentName
import android.content.Intent
import android.graphics.Bitmap
import android.media.MediaMetadata
import android.media.session.MediaController
import android.media.session.MediaSessionManager
import android.media.session.PlaybackState
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.provider.Settings
import android.service.notification.NotificationListenerService
import android.util.Base64
import androidx.core.app.NotificationManagerCompat
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.util.UUID

// Android requires an enabled listener for MediaSessionManager. Never consume
// notifications. The manifest also opts out of notification categories on S+.
class MusicAccess : NotificationListenerService()

@CapacitorPlugin(name = "PaceMusic")
class MusicBridge : Plugin() {
    private val component get() = ComponentName(context, MusicAccess::class.java)
    private val manager get() = checkNotNull(context.getSystemService(MediaSessionManager::class.java))
    private val handler = Handler(Looper.getMainLooper())
    private val starters = mapOf("Spotify" to "com.spotify.music", "YouTube Music" to "com.google.android.apps.youtube.music")
    private var observing = false
    private var current: MediaController? = null
    private var sessionId = ""
    @Volatile private var foreground = true
    private val changed = Runnable { if (foreground) notifyListeners("change", JSObject()) }
    private fun invalidate() {
        handler.removeCallbacks(changed)
        if (foreground) handler.postDelayed(changed, 100)
    }
    private val sessions = MediaSessionManager.OnActiveSessionsChangedListener { invalidate() }
    private val callback = object : MediaController.Callback() {
        override fun onPlaybackStateChanged(state: PlaybackState?) = invalidate()
        override fun onMetadataChanged(metadata: MediaMetadata?) = invalidate()
        override fun onSessionDestroyed() = invalidate()
    }

    private fun authorized() = if (Build.VERSION.SDK_INT >= 27) {
        checkNotNull(context.getSystemService(NotificationManager::class.java)).isNotificationListenerAccessGranted(component)
    } else {
        context.packageName in NotificationManagerCompat.getEnabledListenerPackages(context)
    }

    private fun best(): MediaController? = manager.getActiveSessions(component)
        .mapNotNull { controller ->
            val state = controller.playbackState ?: return@mapNotNull null
            val rank = PlaybackPolicy.rank(state.state)
            if (rank < 3) controller to rank else null
        }.minByOrNull { it.second }?.first

    private fun select(next: MediaController?) {
        if (current?.sessionToken == next?.sessionToken) return
        current?.unregisterCallback(callback)
        current = next
        sessionId = if (next == null) "" else UUID.randomUUID().toString()
        next?.registerCallback(callback, handler)
    }

    @Synchronized private fun clear() {
        handler.removeCallbacks(changed)
        runCatching { select(null) }
        if (observing) runCatching { manager.removeOnActiveSessionsChangedListener(sessions) }
        observing = false
        current = null
        sessionId = ""
    }

    override fun handleOnPause() { foreground = false; clear() }
    override fun handleOnResume() { foreground = true; invalidate() }
    override fun handleOnDestroy() { foreground = false; clear() }

    @PluginMethod fun stop(call: PluginCall) { clear(); call.resolve() }

    @PluginMethod fun access(call: PluginCall) {
        call.resolve(JSObject().put("access", runCatching { authorized() }.getOrDefault(false)))
    }

    @PluginMethod fun settings(call: PluginCall) {
        val detail = if (Build.VERSION.SDK_INT >= 30) Intent(Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS)
            .putExtra(Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME, component.flattenToString()) else null
        val opened = detail != null && runCatching { activity.startActivity(detail) }.isSuccess
        if (opened || runCatching { activity.startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)) }.isSuccess) {
            call.resolve()
        } else call.reject("Open Notification access in Android Settings.")
    }

    // Decode no external URIs. Pass only a bounded, re-encoded, embedded bitmap.
    private fun artwork(track: JSObject, bitmap: Bitmap) {
        val scale = minOf(1.0, 320.0 / maxOf(bitmap.width, bitmap.height))
        val small = Bitmap.createScaledBitmap(bitmap, maxOf(1, (bitmap.width * scale).toInt()),
            maxOf(1, (bitmap.height * scale).toInt()), true)
        val out = ByteArrayOutputStream()
        if (small.compress(Bitmap.CompressFormat.JPEG, 82, out) && out.size() <= 175000) {
            track.put("artwork", "data:image/jpeg;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP))
            val pixel = Bitmap.createScaledBitmap(small, 1, 1, true).getPixel(0, 0)
            track.put("tint", "#%06x".format(pixel and 0xffffff))
        }
    }

    private fun sessionLaunch(controller: MediaController) = controller.sessionActivity
        ?.takeIf { it.creatorPackage == controller.packageName && (Build.VERSION.SDK_INT < 31 || it.isActivity) }

    private fun describe(c: MediaController): JSObject? {
        val state = c.playbackState ?: return null
        if (PlaybackPolicy.rank(state.state) >= 3) return null
        val meta = c.metadata
        val info = meta?.description
        val duration = (meta?.getLong(MediaMetadata.METADATA_KEY_DURATION) ?: 0L).coerceAtLeast(0)
        val speed = state.playbackSpeed.takeIf { it.isFinite() }?.coerceIn(0f, 16f) ?: 1f
        val playing = state.state == PlaybackState.STATE_PLAYING
        val position = PlaybackPolicy.position(state.position, state.lastPositionUpdateTime,
            SystemClock.elapsedRealtime(), playing, speed, duration)
        val pm = context.packageManager
        val label = runCatching { pm.getApplicationLabel(pm.getApplicationInfo(c.packageName, 0)).toString() }
            .getOrNull()?.takeIf { it.isNotBlank() } ?: "Media player"
        val actions = PlaybackPolicy.actions(state.state, state.actions).toMutableList()
        if (Build.VERSION.SDK_INT >= 33 || sessionLaunch(c) != null ||
            pm.getLaunchIntentForPackage(c.packageName) != null) actions.add("open")
        fun field(key: String, fallback: CharSequence?) =
            (meta?.getString(key)?.takeIf { it.isNotBlank() } ?: fallback?.toString().orEmpty()).take(320)
        val track = JSObject()
            .put("session", sessionId).put("app", label.take(128))
            .put("title", field(MediaMetadata.METADATA_KEY_TITLE, info?.title))
            .put("artist", field(MediaMetadata.METADATA_KEY_ARTIST, info?.subtitle))
            .put("album", field(MediaMetadata.METADATA_KEY_ALBUM, info?.description))
            .put("position", position ?: JSONObject.NULL).put("duration", duration)
            .put("speed", speed.toDouble()).put("playing", playing)
            .put("buffering", PlaybackPolicy.rank(state.state) == 1)
            .put("actions", JSONArray(actions))
        info?.iconBitmap?.let { runCatching { artwork(track, it) } }
        return track
    }

    @PluginMethod @Synchronized fun read(call: PluginCall) {
        val result = JSObject().put("access", false).put("track", JSONObject.NULL).put("launchers", JSONArray())
        try {
            if (foreground && authorized()) {
                if (!observing) {
                    manager.addOnActiveSessionsChangedListener(sessions, component, handler)
                    observing = true
                }
                select(best())
                val track = current?.let { describe(it) }
                if (track != null) result.put("track", track)
                else result.put("launchers", JSONArray(starters.filterValues {
                    context.packageManager.getLaunchIntentForPackage(it) != null
                }.keys.toList()))
                result.put("access", true)
            } else clear()
            call.resolve(result)
        } catch (_: Exception) {
            clear()
            call.reject("Player unavailable")
        }
    }

    @PluginMethod @Synchronized fun command(call: PluginCall) {
        val sent = runCatching {
            check(foreground && authorized())
            val c = checkNotNull(current)
            check(call.getString("session") == sessionId && best()?.sessionToken == c.sessionToken)
            val action = checkNotNull(call.getString("action"))
            if (action == "open") {
                // Android 13+ can open the current session owner without broad package visibility.
                val pm = context.packageManager
                if (Build.VERSION.SDK_INT >= 33) {
                    val sender = pm.getLaunchIntentSenderForPackage(c.packageName)
                    activity.startIntentSender(sender, null, 0, 0, 0)
                } else {
                    val pending = sessionLaunch(c)
                    if (pending != null) pending.send()
                    else activity.startActivity(checkNotNull(pm.getLaunchIntentForPackage(c.packageName)))
                }
            } else {
                val state = checkNotNull(c.playbackState)
                check(action in PlaybackPolicy.actions(state.state, state.actions))
                when (action) {
                    "play" -> c.transportControls.play()
                    "pause" -> c.transportControls.pause()
                    "previous" -> c.transportControls.skipToPrevious()
                    "next" -> c.transportControls.skipToNext()
                    else -> error("Unknown action")
                }
            }
        }
        invalidate()
        if (sent.isSuccess) call.resolve() else call.reject("Control unavailable")
    }

    @PluginMethod fun launch(call: PluginCall) {
        val opened = runCatching {
            check(foreground && authorized())
            val pkg = starters.getValue(checkNotNull(call.getString("name")))
            activity.startActivity(checkNotNull(context.packageManager.getLaunchIntentForPackage(pkg)))
        }
        if (opened.isSuccess) call.resolve() else call.reject("Player unavailable")
    }
}
