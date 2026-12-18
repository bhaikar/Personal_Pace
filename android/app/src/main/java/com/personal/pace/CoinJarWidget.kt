package com.personal.pace

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.os.Bundle
import android.view.View
import android.widget.RemoteViews
import org.json.JSONObject
import java.util.UUID

class CoinJarWidget : AppWidgetProvider() {
    private val next = "com.personal.pace.NEXT_GOAL"

    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        render(context, manager, ids)
    }

    override fun onAppWidgetOptionsChanged(
        context: Context, manager: AppWidgetManager, id: Int, options: Bundle
    ) {
        render(context, manager, intArrayOf(id))
    }

    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != next) {
            super.onReceive(context, intent)
            return
        }
        val id = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, -1)
        val manager = AppWidgetManager.getInstance(context)
        if (manager.getAppWidgetInfo(id)?.provider == ComponentName(context, javaClass)) {
            render(context, manager, intArrayOf(id), advance = true)
        }
    }

    override fun onDeleted(context: Context, ids: IntArray) {
        val editor = selection(context).edit()
        ids.forEach { editor.remove(it.toString()) }
        editor.apply()
    }

    private fun selection(context: Context) =
        context.getSharedPreferences("pace_jar_selection", Context.MODE_PRIVATE)

    private fun readGoals(snapshot: JSONObject?, now: Long): List<JarGoal> {
        val rows = snapshot?.optJSONArray("goals") ?: return emptyList()
        return buildList {
            for (i in 0 until rows.length()) {
                val row = rows.optJSONObject(i) ?: continue
                val id = row.optString("id")
                if (runCatching { UUID.fromString(id) }.isFailure) continue
                val goal = JarGoal(
                    id, row.optString("name").take(120),
                    row.optDouble("percent", 0.0).coerceIn(0.0, 100.0),
                    row.optString("status"), row.optString("completed_at")
                )
                if (goal.visibleAt(now)) add(goal)
            }
        }
    }

    private fun render(
        context: Context, manager: AppWidgetManager, ids: IntArray, advance: Boolean = false
    ) {
        val snapshot = WidgetBridge.snapshot(context)?.let {
            runCatching { JSONObject(it) }.getOrNull()
        }
        val goals = readGoals(snapshot, System.currentTimeMillis())
        val dark = when (snapshot?.optString("theme")) {
            "dark" -> true
            "light" -> false
            else -> context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK ==
                Configuration.UI_MODE_NIGHT_YES
        }
        val prefs = selection(context)
        for (id in ids) {
            val key = id.toString()
            val goal = selectJar(goals, prefs.getString(key, null), advance)
            prefs.edit().putString(key, goal?.id).apply()
            val gold = goal?.golden == true
            val accent = context.getColor(when {
                gold -> if (dark) R.color.jar_coin else R.color.jar_bronze
                dark -> R.color.jar_sky
                else -> R.color.jar_blue
            })
            val views = RemoteViews(context.packageName, R.layout.coin_jar)
            val background = if (dark) R.drawable.jar_dark else R.drawable.jar_light
            views.setInt(R.id.jar_card, "setBackgroundResource", background)
            views.setTextColor(R.id.jar_name, context.getColor(if (dark) R.color.jar_light else R.color.jar_ink))
            views.setTextColor(R.id.jar_value, accent)
            views.setTextColor(R.id.jar_switch, accent)
            val title = goal?.name ?: context.getString(
                if (snapshot == null) R.string.jar_signed_out else R.string.jar_empty
            )
            val value = when {
                goal == null -> "Pace"
                gold -> context.getString(R.string.jar_complete)
                else -> goal.percent.toInt().toString() + "%"
            }
            views.setTextViewText(R.id.jar_name, title)
            views.setTextViewText(R.id.jar_value, value)
            views.setImageViewBitmap(R.id.jar_image, drawJar(context, accent, goal))
            val route = goal?.let { "goal/" + it.id } ?: "goals"
            views.setOnClickPendingIntent(R.id.jar_card, WidgetBridge.link(context, route))
            views.setViewVisibility(R.id.jar_switch, if (goals.size > 1) View.VISIBLE else View.GONE)
            if (goals.size > 1) {
                val switch = Intent(context, javaClass).setAction(next)
                    .putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id)
                views.setOnClickPendingIntent(R.id.jar_switch,
                    PendingIntent.getBroadcast(context, id, switch, PendingIntent.FLAG_IMMUTABLE))
            }
            manager.updateAppWidget(id, views)
        }
    }
}
