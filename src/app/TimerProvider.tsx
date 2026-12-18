import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { z } from 'zod'
import { useWorkspace } from './workspace'
import {
  advance,
  countingUp,
  runSchema,
  session,
  start,
  type Run,
} from '../lib/timers'
import { notify, schedule, unlock } from './alerts'
import type { Change } from '../data/model'

function restore(key: string, owner: string) {
  try {
    const value = localStorage.getItem(key)
    if (value) return runSchema.array().parse(JSON.parse(value))
    const prior = z
      .object({
        id: z.uuid(),
        task: z.uuid(),
        kind: z.enum(['work', 'break']),
        started: z.number(),
        end: z.number(),
      })
      .parse(JSON.parse(localStorage.getItem('pace-focus-' + owner) ?? 'null'))
    const duration = prior.end - prior.started
    return [
      runSchema.parse({
        ...start('pomodoro', 'Task focus', 0, { task: prior.task }),
        id: prior.id,
        phase: prior.kind === 'work' ? 'focus' : 'short',
        started: prior.started,
        end: prior.end,
        duration,
        remaining: duration,
      }),
    ]
  } catch {
    return []
  }
}
type Controls = {
  runs: Run[]
  now: number
  put: (run: Run) => void
  stop: (run: Run, log?: boolean) => void
}
const Context = createContext<Controls | null>(null)
export function useTimers() {
  const value = useContext(Context)
  if (!value) throw Error('Timer provider missing')
  return value
}
export function TimerProvider({ children }: { children: ReactNode }) {
  const { owner, save, report } = useWorkspace()
  const key = 'pace-timers-' + owner
  const [runs, set] = useState(() => restore(key, owner)),
    [now, tick] = useState(Date.now)
  const current = useRef(runs),
    busy = useRef(new Set<string>()),
    retryAt = useRef(0)
  function update(list: Run[]) {
    current.current = list
    localStorage.setItem(key, JSON.stringify(list))
    set(list)
    tick(Date.now())
  }
  function put(r: Run) {
    // Two launcher taps may arrive before React renders the first run.
    if (
      r.kind === 'pomodoro' &&
      current.current.some((v) => v.kind === 'pomodoro' && v.id !== r.id)
    )
      return
    unlock()
    update([...current.current.filter((v) => v.id !== r.id), r])
  }
  async function finish(
    run: Run,
    next: Run | null,
    changes: Change[],
    expired: boolean,
  ) {
    if (busy.current.has(run.id)) return
    busy.current.add(run.id)
    try {
      if (changes.length) await save(changes)
      if (!current.current.includes(run)) return
      update(
        current.current.flatMap((v) => (v !== run ? [v] : next ? [next] : [])),
      )
      if (expired) {
        const message =
          run.label +
          ' · ' +
          (run.kind === 'pomodoro' ? run.phase + ' finished' : 'time is up')
        report(message)
        notify(message)
      } else if (changes.length) report('Session saved')
    } catch (e) {
      retryAt.current = Date.now() + 10000
      report(String(e))
    } finally {
      busy.current.delete(run.id)
    }
  }
  function stop(run: Run, log = false) {
    void finish(run, null, log ? session(run, owner, Date.now()) : [], false)
  }
  useEffect(() => {
    const refresh = () => {
      if (!document.hidden) {
        tick(Date.now())
        void schedule(current.current).catch(() =>
          report('Could not schedule timer alerts. Check Android permissions.'),
        )
      }
    }
    const changed = (e: StorageEvent) => {
      if (e.key === key) {
        current.current = restore(key, owner)
        set(current.current)
      }
    }
    const wake = () => unlock()
    window.addEventListener('pointerdown', wake)
    window.addEventListener('storage', changed)
    window.addEventListener('pace-alerts', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.removeEventListener('pointerdown', wake)
      window.removeEventListener('storage', changed)
      window.removeEventListener('pace-alerts', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [key])
  useEffect(() => {
    void schedule(runs).catch(() =>
      report('Could not schedule timer alerts. Check Android permissions.'),
    )
    if (!runs.some((r) => r.end !== null)) return
    const id = setInterval(() => tick(Date.now()), 500)
    return () => clearInterval(id)
  }, [runs])
  useEffect(() => {
    if (now < retryAt.current) return
    for (const run of runs)
      if (!countingUp(run) && run.end !== null && run.end <= now) {
        const { next, changes } = advance(run, owner, now)
        void finish(run, next, changes, true)
      }
  }, [runs, now])
  return (
    <Context.Provider value={{ runs, now, put, stop }}>
      {children}
    </Context.Provider>
  )
}
