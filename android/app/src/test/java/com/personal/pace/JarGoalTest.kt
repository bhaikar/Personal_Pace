package com.personal.pace

import org.junit.Assert.*
import org.junit.Test

class JarGoalTest {
    private val first = JarGoal("a", "First", 50.0, "active", null)
    private val other = first.copy(id = "b")
    private val done = first.copy(id = "c", status = "completed", completedAt = "1970-01-01T05:30:00.123456+05:30")

    @Test fun expiryIsMeasuredFromCompletionEvenWithAnOldSnapshot() {
        assertTrue(done.visibleAt(86_400_122L))
        assertFalse(done.visibleAt(86_400_123L))
        assertTrue(done.copy(completedAt = "1970-01-01T00:00:00Z").visibleAt(0))
        assertFalse(done.copy(completedAt = "invalid").visibleAt(0))
        assertFalse(first.copy(status = "archived").visibleAt(0))
    }

    @Test fun selectedJarStaysGoldUntilItExpires() {
        val jars = listOf(first, done, other)
        assertEquals(done, selectJar(jars, "c", false))
        assertEquals(first, selectJar(jars.filter { it.visibleAt(86_400_123L) }, "c", false))
        assertEquals(first, selectJar(jars, "removed", false))
        assertNull(selectJar(emptyList(), "a", false))
    }

    @Test fun cyclingWrapsAndDefaultsToTheFirstActiveGoal() {
        val jars = listOf(done, first, other)
        assertEquals(first, selectJar(jars, null, false))
        assertEquals(other, selectJar(jars, "a", true))
        assertEquals(done, selectJar(jars, "b", true))
    }
}
