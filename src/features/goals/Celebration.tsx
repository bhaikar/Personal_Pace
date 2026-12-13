import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { achievements } from '../../lib/goals'
import type { Data } from '../../data/model'
export function Celebration({ data }: { data: Data }) {
  const previous = useRef(data),
    [event, setEvent] = useState<{
      message: string
      big: boolean
      id: string
    } | null>(null)
  useEffect(() => {
    const old = previous.current
    previous.current = data
    const { completed, reached } = achievements(old, data)
    if (!completed.length && !reached.length) return
    setEvent({
      id: crypto.randomUUID(),
      big: completed.length > 0,
      message: [
        ...completed.map((g) => 'Goal complete · ' + g.title),
        ...reached.map((m) => 'Milestone reached · ' + m.title),
      ]
        .filter(Boolean)
        .join(' · '),
    })
  }, [data])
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
                background: ['#82b8a0', '#ead372', '#d97a62'][i % 3],
              } as CSSProperties
            }
          />
        ))}
      </div>
    </div>
  ) : null
}
