package com.personal.pace

import android.media.session.PlaybackState as State
import org.junit.Assert.*
import org.junit.Test

class PlaybackPolicyTest {
    @Test fun playingWinsOverAnInactivePlayer() {
        val candidates = listOf(State.STATE_ERROR, State.STATE_PAUSED, State.STATE_PLAYING)
        assertEquals(State.STATE_PLAYING, candidates.minBy(PlaybackPolicy::rank))
        assertTrue(PlaybackPolicy.rank(State.STATE_STOPPED) > PlaybackPolicy.rank(State.STATE_PAUSED))
    }

    @Test fun doesNotAddRestrictedCommands() {
        val flags = State.ACTION_PLAY_PAUSE or State.ACTION_SKIP_TO_NEXT
        assertEquals(listOf("pause", "next"), PlaybackPolicy.actions(State.STATE_PLAYING, flags))
        assertEquals(listOf("play", "next"), PlaybackPolicy.actions(State.STATE_PAUSED, flags))
        assertTrue(PlaybackPolicy.actions(State.STATE_PLAYING, State.ACTION_PLAY).isEmpty())
        assertTrue(PlaybackPolicy.actions(State.STATE_BUFFERING, flags).isEmpty())
        assertTrue(PlaybackPolicy.actions(State.STATE_PAUSED, 0L).isEmpty())
    }

    @Test fun estimatesPositionWithElapsedTimeAndSpeed() {
        assertEquals(2500L, PlaybackPolicy.position(1000, 1000, 2000, true, 1.5f, 4000))
        assertEquals(4000L, PlaybackPolicy.position(3000, 1000, 4000, true, 1f, 4000))
        assertEquals(2000L, PlaybackPolicy.position(2000, 1000, 4000, false, 1f, 4000))
        assertNull(PlaybackPolicy.position(-1, 1000, 4000, true, 1f, 0))
    }
}
