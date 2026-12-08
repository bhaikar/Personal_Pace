import { useEffect, useRef, useState } from 'react'
import { Coffee, Pause, Play, Timer } from 'lucide-react'
import { z } from 'zod'
import { useWorkspace } from '../app/workspace'
const timerSchema = z.object({
  id: z.uuid(),
  task: z.uuid(),
  started: z.number(),
  end: z.number(),
  kind: z.enum(['work', 'break']),
})
type Clock = z.infer<typeof timerSchema>
function stored(key: string) {
  try {
    return timerSchema.parse(JSON.parse(localStorage.getItem(key) ?? 'null'))
  } catch {
    return null
  }
}
export function Focus({ visible }: { visible: boolean }) {
  const w = useWorkspace(),
    key = 'pace-focus-' + w.owner
  const [timer, setTimer] = useState<Clock | null>(() => stored(key)),
    [now, setNow] = useState(Date.now)
  const [chosen, setChosen] = useState(''),
    [length, setLength] = useState(25),
    [breakTask, setBreakTask] = useState('')
  const [problem, setProblem] = useState(''),
    saving = useRef(false)
  const active = w.data.tasks.filter(
    (t) => !t.deleted_at && t.status !== 'done',
  )
  const task = chosen || active[0]?.id || ''
  function record(value: Clock | null) {
    if (value) localStorage.setItem(key, JSON.stringify(value))
    else localStorage.removeItem(key)
    setTimer(value)
  }
  async function stop() {
    if (!timer || saving.current) return
    saving.current = true
    try {
      if (timer.kind === 'work') {
        const duration = Math.max(
          1,
          Math.floor((Math.min(Date.now(), timer.end) - timer.started) / 1000),
        )
        await w.save(
          [
            {
              table: 'focus_sessions',
              row: {
                id: timer.id,
                user_id: w.owner,
                task_id: timer.task,
                started_at: new Date(timer.started).toISOString(),
                duration_seconds: duration,
                updated_at: new Date().toISOString(),
                deleted_at: null,
              },
            },
          ],
          'Focus session logged',
        )
        setBreakTask(timer.task)
      }
      record(null)
      setProblem('')
    } catch (e) {
      setProblem(String(e))
    } finally {
      saving.current = false
    }
  }
  useEffect(() => {
    if (!timer) return
    const id = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(id)
  }, [timer])
  useEffect(() => {
    if (timer && now >= timer.end && !problem) void stop()
  })
  useEffect(() => {
    const sync = (e: StorageEvent) => {
      if (e.key === key) setTimer(stored(key))
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [key])
  function start(kind: Clock['kind']) {
    const ts = Date.now()
    setProblem('')
    setNow(ts)
    record({
      id: crypto.randomUUID(),
      task: kind === 'work' ? task : breakTask,
      kind,
      started: ts,
      end: ts + (kind === 'work' ? length : 5) * 60000,
    })
    setBreakTask('')
  }
  if (!visible) return null
  const seconds = timer
    ? Math.max(0, Math.ceil((timer.end - now) / 1000))
    : length * 60
  return (
    <section className="card focus-card">
      <header className="section-head">
        <h2>
          <Timer size={19} />
          Focus session
        </h2>
      </header>
      {timer ? (
        <p>
          {timer.kind === 'break'
            ? 'Short break'
            : (w.data.tasks.find((t) => t.id === timer.task)?.title ??
              'Focus task')}
        </p>
      ) : (
        <label>
          Focus on
          <select
            aria-label="Focus task"
            value={task}
            onChange={(e) => setChosen(e.target.value)}
          >
            {!active.length && <option value="">Add a task to start</option>}
            {active.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="timer-line">
        <strong>
          {String(Math.floor(seconds / 60)).padStart(2, '0')}:
          {String(seconds % 60).padStart(2, '0')}
        </strong>
        {!timer && (
          <select
            aria-label="Focus duration"
            value={length}
            onChange={(e) => setLength(Number(e.target.value))}
          >
            {[5, 15, 25, 50].map((n) => (
              <option key={n} value={n}>
                {n} min
              </option>
            ))}
          </select>
        )}
      </div>
      {timer ? (
        <button className="primary" onClick={() => void stop()}>
          <Pause size={15} />
          {timer.kind === 'work' ? 'Finish and log' : 'End break'}
        </button>
      ) : (
        <div className="focus-actions">
          <button
            className="primary"
            disabled={!active.some((t) => t.id === task)}
            onClick={() => start('work')}
          >
            <Play size={15} />
            Start focus
          </button>
          {breakTask && (
            <button onClick={() => start('break')}>
              <Coffee size={16} />5 min break
            </button>
          )}
        </div>
      )}
      {problem && <p role="alert">{problem}</p>}
    </section>
  )
}
