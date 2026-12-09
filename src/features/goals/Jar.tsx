import { useEffect, useId, useRef, useState } from 'react'
import type { Goal, Checkin, Milestone } from '../../data/model'
import { entriesFor, progress } from '../../lib/goals'
export function Jar({
  goal,
  rows,
  milestones,
  small = false,
}: {
  goal: Goal
  rows: Checkin[]
  milestones: Milestone[]
  small?: boolean
}) {
  const clip = useId(),
    entries = entriesFor(goal.id, rows),
    ratio = Math.min(1, progress(goal, rows).ratio)
  const previous = useRef(new Set(entries.map((e) => e.id))),
    [drop, setDrop] = useState(0)
  useEffect(() => {
    const ids = new Set(entries.map((e) => e.id))
    const added = entries.find((e) => !previous.current.has(e.id))
    if (added) setDrop((sequence) => sequence + 1)
    previous.current = ids
  }, [entries])
  const count = Math.min(60, entries.length)
  return (
    <svg
      className={'goal-jar ' + (small ? 'small' : '')}
      viewBox="0 0 170 150"
      role="img"
      aria-label={goal.title + ' jar, ' + Math.round(ratio * 100) + '% full'}
      style={{ color: goal.color }}
    >
      <defs>
        <clipPath id={clip}>
          <path d="M34 28H102Q102 35 110 41V119Q110 135 95 135H41Q26 135 26 119V41Q34 35 34 28Z" />
        </clipPath>
      </defs>
      <g clipPath={'url(#' + clip + ')'}>
        <rect
          x="25"
          y="26"
          width="86"
          height="110"
          fill="currentColor"
          opacity=".09"
        />
        <rect
          className="jar-level"
          x="25"
          y="26"
          width="86"
          height="110"
          fill="currentColor"
          opacity=".38"
          style={{ transform: 'translateY(' + (1 - ratio) * 110 + 'px)' }}
        />
        {Array.from({ length: count }, (_, i) => (
          <circle
            key={i}
            cx={33 + (i % 8) * 10 + (Math.floor(i / 8) % 2) * 2}
            cy={129 - Math.floor(i / 8) * 10}
            r="4.7"
            fill="currentColor"
          />
        ))}
        {drop > 0 && (
          <circle
            key={drop}
            className="falling-marble"
            cx="69"
            cy="24"
            r="5"
            fill="currentColor"
          />
        )}
      </g>
      <path
        d="M34 28H102Q102 35 110 41V119Q110 135 95 135H41Q26 135 26 119V41Q34 35 34 28Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
      />
      <rect
        x="30"
        y="18"
        width="76"
        height="11"
        rx="4"
        fill="var(--surface)"
        stroke="currentColor"
        strokeWidth="2.5"
      />
      <path
        d="M32 53V93"
        stroke="white"
        opacity=".65"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {milestones
        .filter((m) => m.goal_id === goal.id && !m.deleted_at)
        .map((m) => {
          const y = 133 - Math.min(1, m.target_value / goal.target_value) * 101
          return (
            <g key={m.id}>
              <title>
                {m.title} · {m.target_value}
              </title>
              <path d={'M104 ' + y + 'h10'} stroke="currentColor" />
              <text x="117" y={y + 3} fontSize="9" fill="var(--muted)">
                {m.target_value}
              </text>
            </g>
          )
        })}
    </svg>
  )
}
