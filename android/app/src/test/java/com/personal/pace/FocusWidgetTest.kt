package com.personal.pace

import org.junit.Assert.assertEquals
import org.junit.Test
import java.util.Calendar

class FocusWidgetTest {
    private val today = Calendar.getInstance().apply {
        set(2026, Calendar.JANUARY, 1, 0, 0, 0)
        set(Calendar.MILLISECOND, 0)
    }.timeInMillis

    @Test fun hidePrivateFieldsOnLogoutAndAfterLocalMidnight() {
        assertEquals(FocusState.SIGNED_OUT, focusState(null, today, true, 3, false))
        assertEquals(FocusState.REFRESH, focusState(today - 1, today, true, 3, false))
        assertEquals(FocusState.TASK, focusState(today, today + 1, true, 3, false))
    }

    @Test fun scheduledWorkWithoutAPriorityIsNotAllDone() {
        assertEquals(FocusState.CHOOSE, focusState(today, today, false, 1, false))
        assertEquals(FocusState.EMPTY, focusState(today, today, false, 0, false))
        assertEquals(FocusState.COMPLETE, focusState(today, today, false, 0, true))
    }
}
