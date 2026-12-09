import { useEffect, useRef, useState, type CSSProperties } from 'react'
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
    const completed = data.goals.find(
      (g) =>
        !g.deleted_at &&
        g.status === 'completed' &&
        old.goals.some((p) => p.id === g.id && p.status === 'active'),
    )
    const reached = data.milestones.filter(
      (m) =>
        !m.deleted_at &&
        m.reached_at &&
        old.milestones.some((p) => p.id === m.id && !p.reached_at),
    )
    if (!completed && !reached.length) return
    setEvent({
      id: crypto.randomUUID(),
      big: Boolean(completed),
      message: [
        completed ? 'Goal complete · ' + completed.title : '',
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
    <div key={event.id} className="goal-celebration" role="status">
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
