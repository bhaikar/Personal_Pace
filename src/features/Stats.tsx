import { Panel, Stat, Sparkline } from '../app/ui'
import { BarChart3, Check, Flame, Timer } from 'lucide-react'
import { useWorkspace } from '../app/workspace'
import { dayKey, dayOffset } from '../lib/tasks'
import { StudySummary } from './Study'
export function Stats({ now }: { now: Date }) {
  const { data } = useWorkspace(),
    today = dayKey(now)
  const days = new Map<string, number>()
  for (const task of data.tasks)
    if (task.status === 'done' && task.completed_at && !task.deleted_at) {
      const key = dayKey(new Date(task.completed_at))
      days.set(key, (days.get(key) ?? 0) + 1)
    }
  const start = dayOffset(-((now.getDay() + 6) % 7), now)
  const week = Array.from({ length: 7 }, (_, i) => dayOffset(i, start))
  const counts = week.map((d) => days.get(dayKey(d)) ?? 0),
    max = Math.max(1, ...counts)
  let streak = 0,
    cursor = days.has(today) ? now : dayOffset(-1, now)
  while (days.has(dayKey(cursor))) {
    streak++
    cursor = dayOffset(-1, cursor)
  }
  const sessions = data.focus_sessions.filter(
    (s) => !s.deleted_at && dayKey(new Date(s.started_at)) === today
  )
  const mins = Math.round(
    sessions.reduce((total, s) => total + s.duration_seconds, 0) / 60
  )
  return (
    <>
      <header className="page-head">
        <div>
          <div className="date-line">
            <BarChart3 size={16} />
            Activity
          </div>
          <h1>Stats</h1>
        </div>
      </header>
      <div className="stat-grid">
        {(
          [
            [Check, 'Done today', days.get(today) ?? 0],
            [BarChart3, 'Done this week', counts.reduce((a, b) => a + b, 0)],
            [Flame, 'Day streak', streak],
            [Timer, 'Focus minutes today', mins],
          ] as const
        ).map(([Icon, label, value]) => (
          <Panel key={label}>
            <Stat label={label} value={value} />
          </Panel>
        ))}
      </div>
      <section className="card">
        <div className="section-head">
          <h2>Weekly completions</h2>
          <small>
            Week of{' '}
            {start.toLocaleDateString([], { month: 'short', day: 'numeric' })}
          </small>
        </div>
        <Sparkline values={counts} />
        <div className="bars">
          {week.map((day, i) => (
            <div key={i} className={dayKey(day) === today ? 'current' : ''}>
              <b>{counts[i]}</b>
              <i style={{ height: (counts[i] / max) * 120 + 3 + 'px' }} />
              <small>{day.toLocaleDateString([], { weekday: 'short' })}</small>
            </div>
          ))}
        </div>
      </section>
      <section className="card tool-stack mt-4">
        <h2>Study Time</h2>
        <StudySummary now={now} />
      </section>
    </>
  )
}
