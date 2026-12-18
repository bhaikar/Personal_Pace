package com.personal.pace

import java.text.SimpleDateFormat
import java.util.Locale

internal data class JarGoal(
    val id: String,
    val name: String,
    val percent: Double,
    val status: String,
    val completedAt: String?
) {
    val golden get() = status == "completed"

    fun visibleAt(now: Long): Boolean {
        if (status == "active") return true
        if (!golden || completedAt == null) return false
        // Supabase can return microseconds, while older Android supports milliseconds.
        val iso = timestamp.matchEntire(completedAt) ?: return false
        val (date, fraction, offset) = iso.destructured
        val normalized = date + "." + fraction.padEnd(3, '0').take(3) + offset
        val parser = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSSXXX", Locale.US)
        parser.isLenient = false
        val time = runCatching { parser.parse(normalized)?.time }.getOrNull() ?: return false
        return now - time in 0L until 86_400_000L
    }

    companion object {
        private val timestamp = Regex("""(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(?:\.(\d+))?(Z|[+-]\d\d:\d\d)""")
    }
}

internal fun selectJar(goals: List<JarGoal>, selected: String?, advance: Boolean): JarGoal? {
    val index = goals.indexOfFirst { it.id == selected }
    if (index < 0) return goals.firstOrNull { !it.golden } ?: goals.firstOrNull()
    return if (advance) goals[(index + 1) % goals.size] else goals[index]
}
