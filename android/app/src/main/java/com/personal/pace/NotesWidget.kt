package com.personal.pace

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.graphics.Color
import android.view.View
import android.widget.RemoteViews
import org.json.JSONObject

class NotesWidget : AppWidgetProvider() {
    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        val snapshot = WidgetBridge.snapshot(context)?.let { runCatching { JSONObject(it) }.getOrNull() }
        val notes = snapshot?.optJSONArray("notes")
        val dark = WidgetBridge.isDark(context, snapshot)
        val accent = context.getColor(if (dark) R.color.jar_sky else R.color.jar_blue)
        val text = context.getColor(if (dark) R.color.jar_light else R.color.jar_ink)
        val muted = context.getColor(if (dark) R.color.focus_muted_dark else R.color.focus_muted_light)
        val views = RemoteViews(context.packageName, R.layout.notes_widget).apply {
            setInt(R.id.notes_card, "setBackgroundResource", if (dark) R.drawable.jar_dark else R.drawable.jar_light)
            setTextColor(R.id.notes_heading, accent)
            setTextColor(R.id.notes_reorder, accent)
            setTextColor(R.id.notes_empty, muted)
            setOnClickPendingIntent(R.id.notes_card, WidgetBridge.link(context, "notes"))
            setOnClickPendingIntent(R.id.notes_reorder, WidgetBridge.link(context, "notes-order"))
            setViewVisibility(R.id.notes_reorder, if (snapshot == null) View.GONE else View.VISIBLE)
            setTextViewText(R.id.notes_empty, context.getString(
                if (snapshot == null) R.string.jar_signed_out else R.string.notes_empty
            ))
            removeAllViews(R.id.notes_rows)
            val count = minOf(3, notes?.length() ?: 0)
            setViewVisibility(R.id.notes_empty, if (count == 0) View.VISIBLE else View.GONE)
            for (i in 0 until count) {
                val note = notes?.optJSONObject(i) ?: continue
                val color = runCatching { Color.parseColor(note.optString("color")) }.getOrDefault(accent)
                val excerpt = note.optString("excerpt")
                val route = "note/" + note.optString("id")
                addView(R.id.notes_rows, RemoteViews(context.packageName, R.layout.notes_row).apply {
                    setInt(R.id.notes_marker, "setBackgroundColor", color)
                    setTextViewText(R.id.notes_title, note.optString("title"))
                    setTextViewText(R.id.notes_excerpt, excerpt)
                    setTextColor(R.id.notes_title, text)
                    setTextColor(R.id.notes_excerpt, muted)
                    setViewVisibility(R.id.notes_excerpt, if (excerpt.isEmpty()) View.GONE else View.VISIBLE)
                    setOnClickPendingIntent(R.id.notes_row, WidgetBridge.link(context, route))
                })
            }
        }
        manager.updateAppWidget(ids, views)
    }
}
