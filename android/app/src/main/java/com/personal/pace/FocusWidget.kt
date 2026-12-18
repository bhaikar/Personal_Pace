package com.personal.pace

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.os.Bundle
import android.view.View
import android.widget.RemoteViews
import org.json.JSONObject
import java.util.Calendar

internal enum class FocusState { SIGNED_OUT, REFRESH, TASK, COMPLETE, CHOOSE, EMPTY }

internal fun focusState(
    timestamp: Long?, now: Long, hasTask: Boolean, left: Int, allDone: Boolean
): FocusState {
    if (timestamp == null) return FocusState.SIGNED_OUT
    val saved = Calendar.getInstance().apply { timeInMillis = timestamp }
    val today = Calendar.getInstance().apply { timeInMillis = now }
    return when {
        saved[Calendar.YEAR] != today[Calendar.YEAR] ||
            saved[Calendar.DAY_OF_YEAR] != today[Calendar.DAY_OF_YEAR] -> FocusState.REFRESH
        hasTask -> FocusState.TASK
        left > 0 -> FocusState.CHOOSE
        allDone -> FocusState.COMPLETE
        else -> FocusState.EMPTY
    }
}

class FocusWidget : AppWidgetProvider() {
    override fun onAppWidgetOptionsChanged(
        context: Context, manager: AppWidgetManager, id: Int, options: Bundle
    ) {
        onUpdate(context, manager, intArrayOf(id))
    }

    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        val snapshot = WidgetBridge.snapshot(context)?.let { runCatching { JSONObject(it) }.getOrNull() }
        val task = snapshot?.optJSONObject("task")
        val left = snapshot?.optInt("left") ?: 0
        val state = focusState(
            snapshot?.optLong("timestamp"), System.currentTimeMillis(),
            !task?.optString("id").isNullOrBlank(), left, snapshot?.optBoolean("allDone") == true
        )
        val current = task?.takeIf { state == FocusState.TASK }
        val title = when (state) {
            FocusState.SIGNED_OUT -> context.getString(R.string.jar_signed_out)
            FocusState.REFRESH -> context.getString(R.string.focus_refresh)
            FocusState.TASK -> current?.optString("title")
            FocusState.COMPLETE -> context.getString(R.string.focus_complete)
            FocusState.CHOOSE -> context.getString(R.string.focus_choose)
            FocusState.EMPTY -> context.getString(R.string.focus_empty)
        }
        val meta = current?.let { row ->
            listOf("time", "category").filterNot { row.isNull(it) }
                .joinToString(" · ") { row.optString(it) }
        }.orEmpty()
        val count = if (state == FocusState.SIGNED_OUT || state == FocusState.REFRESH) ""
            else context.getString(R.string.focus_remaining, left)
        val taskId = current?.optString("id")
        val timer = snapshot?.optBoolean("hasPomodoro") == true
        val action = when {
            timer -> context.getString(R.string.focus_open)
            taskId != null -> context.getString(R.string.focus_start, snapshot?.optInt("focusMinutes", 25) ?: 25)
            else -> context.getString(R.string.focus_today)
        }
        val route = when {
            timer -> "timer"
            taskId != null -> "focus/$taskId"
            else -> "today"
        }
        val dark = WidgetBridge.isDark(context, snapshot)
        val muted = context.getColor(if (dark) R.color.focus_muted_dark else R.color.focus_muted_light)
        val views = RemoteViews(context.packageName, R.layout.focus_widget).apply {
            setInt(R.id.focus_card, "setBackgroundResource", if (dark) R.drawable.jar_dark else R.drawable.jar_light)
            setInt(R.id.focus_action, "setBackgroundResource",
                if (dark) R.drawable.focus_action_dark else R.drawable.focus_action_light)
            setTextColor(R.id.focus_heading, context.getColor(if (dark) R.color.jar_sky else R.color.jar_blue))
            setTextColor(R.id.focus_title, context.getColor(if (dark) R.color.jar_light else R.color.jar_ink))
            setTextColor(R.id.focus_meta, muted)
            setTextColor(R.id.focus_left, muted)
            setTextColor(R.id.focus_action, context.getColor(if (dark) R.color.jar_ink else R.color.jar_light))
            setTextViewText(R.id.focus_title, title)
            setTextViewText(R.id.focus_left, count)
            setTextViewText(R.id.focus_meta, meta)
            setTextViewText(R.id.focus_action, action)
            setViewVisibility(R.id.focus_action, if (snapshot == null) View.GONE else View.VISIBLE)
            setOnClickPendingIntent(R.id.focus_card, WidgetBridge.link(context, taskId?.let { "task/$it" } ?: "today"))
            setOnClickPendingIntent(R.id.focus_action, WidgetBridge.link(context, route))
        }
        manager.updateAppWidget(ids, views)
    }
}
