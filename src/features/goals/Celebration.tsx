import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { achievements } from '../../lib/goals'
import type { Data } from '../../data/model'
export function Celebration({ data }: { data: Data }) {
  const previous = useRef(data),
    [event, setEvent] = useState<{
      goalIds: string[]
      milestoneIds: string[]
      message: string
      big: boolean
      id: string
    } | null>(null)
  useEffect(() => {
    const old = previous.current
    previous.current = data
    const { completed, reached } = achievements(old, data)
    if (!completed.length && !reached.length) {
      // Undo can arrive before the celebration timeout.
      if (
        event &&
        (event.goalIds.some(
          (id) =>
            !data.goals.some(
              (g) => g.id === id && !g.deleted_at && g.status === 'completed'
            )
        ) ||
          event.milestoneIds.some(
            (id) =>
              !data.milestones.some(
                (m) => m.id === id && !m.deleted_at && m.reached_at
              )
          ))
      )
        setEvent(null)
      return
    }
    setEvent({
      id: crypto.randomUUID(),
      goalIds: completed.map((g) => g.id),
      milestoneIds: reached.map((m) => m.id),
      big: completed.length > 0,
      message: [
        ...completed.map((g) => 'Goal complete · ' + g.title),
        ...reached.map((m) => 'Milestone reached · ' + m.title),
      ]
        .filter(Boolean)
        .join(' · '),
    })
  }, [data, event])
  useEffect(() => {
    if (event) {
      const timer = setTimeout(() => setEvent(null), 3200)
      return () => clearTimeout(timer)
    }
  }, [event])
  return event ? (
    <div
      key={event.id}
      className={'goal-celebration' + (event.big ? ' goal-complete' : '')}
      role="status"
    >
      {event.message}
      <div className="goal-confetti" aria-hidden="true">
        {Array.from({ length: event.big ? 36 : 14 }, (_, i) => (
          <i
            key={i}
            style={
              {
                '--dx': Math.sin(i * 17) * 145 + 'px',
                '--dy': -28 - (i % 7) * 11 + 'px',
                background: [
                  'var(--accent)',
                  'var(--accent-text)',
                  'var(--text)',
                ][i % 3],
              } as CSSProperties
            }
          />
        ))}
      </div>
    </div>
  ) : null
}
