import { z } from 'zod'
import { v5 } from 'uuid'
import { fresh, pomodoroSchema, type Change } from '../data/model'
export const defaults = {
  focus: 25,
  short: 5,
  long: 15,
  interval: 4,
  autoBreak: false,
  autoFocus: false,
}
export const runSchema = z.object({
  id: z.uuid(),
  label: z.string().min(1),
  kind: z.enum(['countdown', 'watch', 'study', 'pomodoro']),
  task: z.uuid().optional(),
  subject: z.uuid().optional(),
  config: pomodoroSchema,
  phase: z.enum(['focus', 'short', 'long']),
  completed: z.int().nonnegative(),
  started: z.number(),
  end: z.number().nullable(),
  remaining: z.number().nonnegative(),
  duration: z.number().nonnegative(),
})
export type Run = z.infer<typeof runSchema>
export function start(
  kind: Run['kind'],
  label: string,
  seconds = 0,
  options: Partial<Pick<Run, 'task' | 'subject' | 'config'>> = {},
  now = Date.now(),
): Run {
  const config = options.config ?? defaults
  const duration = kind === 'pomodoro' ? config.focus * 60000 : seconds * 1000
  return runSchema.parse({
    id: crypto.randomUUID(),
    kind,
    label,
    ...options,
    config,
    phase: 'focus',
    completed: 0,
    started: now,
    end: now + duration,
    duration,
    remaining: duration,
  })
}
export const countingUp = (r: Run) => r.kind === 'watch' || r.kind === 'study'
export function display(r: Run, now: number) {
  if (r.end === null) return r.remaining
  return Math.max(0, countingUp(r) ? now - r.end : r.end - now)
}
export function toggle(r: Run, now: number): Run {
  if (r.end !== null) return { ...r, end: null, remaining: display(r, now) }
  return {
    ...r,
    started: r.remaining === r.duration ? now : r.started,
    end: now + (countingUp(r) ? -r.remaining : r.remaining),
  }
}
export function following(r: Run, at: number): Run | null {
  if (r.kind !== 'pomodoro') return null
  const completed = r.completed + Number(r.phase === 'focus')
  const phase =
    r.phase !== 'focus'
      ? 'focus'
      : completed % r.config.interval
        ? 'short'
        : 'long'
  const duration = r.config[phase] * 60000
  const auto = phase === 'focus' ? r.config.autoFocus : r.config.autoBreak
  return {
    ...r,
    phase,
    completed,
    started: at,
    duration,
    remaining: duration,
    end: auto ? at + duration : null,
  }
}
export function session(r: Run, owner: string, now: number): Change[] {
  if (r.phase !== 'focus' || (!r.task && !r.subject)) return []
  const ms = countingUp(r) ? display(r, now) : r.duration - display(r, now)
  if (ms < 1000) return []
  const row = {
    ...fresh(owner),
    id: r.completed === 0 ? r.id : v5('session-' + r.completed, r.id),
    started_at: new Date(r.started).toISOString(),
    duration_seconds: Math.floor(ms / 1000),
  }
  if (r.subject)
    return [
      {
        table: 'study_sessions',
        row: {
          ...row,
          subject_id: r.subject,
          source: r.kind === 'study' ? 'timer' : 'pomodoro',
          note: null,
        },
      },
    ]
  return [{ table: 'focus_sessions', row: { ...row, task_id: r.task! } }]
}
export function advance(run: Run, owner: string, now: number) {
  const changes: Change[] = []
  let next: Run | null = run
  while (next && !countingUp(next) && next.end !== null && next.end <= now) {
    changes.push(...session(next, owner, next.end))
    next = following(next, next.end)
  }
  return { next, changes }
}
// Android may deliver an inexact alarm after the WebView reaches zero.
// Only supersede future alarms. Never revoke a due alert during catch-up.
export function cancelPending(
  deadline: unknown,
  retained: boolean,
  now: number,
) {
  return !retained && (typeof deadline !== 'number' || deadline > now)
}
export function timeText(seconds: number) {
  const units = [Math.floor(seconds / 60) % 60, seconds % 60]
  if (seconds >= 3600) units.unshift(Math.floor(seconds / 3600))
  return units.map((v) => String(v).padStart(2, '0')).join(':')
}
