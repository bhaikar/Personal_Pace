package com.personal.pace

import android.media.session.PlaybackState as State

// Android already orders equal-priority sessions. Prefer live audio over a stale pause.
internal object PlaybackPolicy {
    fun rank(state: Int) = when (state) {
        State.STATE_PLAYING -> 0
        State.STATE_BUFFERING, State.STATE_CONNECTING -> 1
        State.STATE_PAUSED -> 2
        else -> 3
    }

    fun actions(state: Int, flags: Long): List<String> = buildList {
        fun allows(mask: Long) = (flags and mask) != 0L
        if (state != State.STATE_PLAYING && state != State.STATE_PAUSED) return@buildList
        if (allows(State.ACTION_SKIP_TO_PREVIOUS)) add("previous")
        if (state == State.STATE_PLAYING && allows(State.ACTION_PAUSE or State.ACTION_PLAY_PAUSE)) add("pause")
        if (state == State.STATE_PAUSED && allows(State.ACTION_PLAY or State.ACTION_PLAY_PAUSE)) add("play")
        if (allows(State.ACTION_SKIP_TO_NEXT)) add("next")
    }

    fun position(position: Long, updated: Long, now: Long, playing: Boolean, speed: Float, duration: Long): Long? {
        if (position < 0) return null
        val delta = if (playing && updated in 1..now) (now - updated) * speed.toDouble() else 0.0
        return (position + delta).toLong().coerceIn(0L, if (duration > 0) duration else Long.MAX_VALUE)
    }
}
