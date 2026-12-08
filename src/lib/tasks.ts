import { RRule } from 'rrule'
import { v5 } from 'uuid'
import type { Task, Change } from '../data/model'
export function dayKey(date = new Date()) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}
export function dayOffset(days: number, from = new Date()) {
  const result = new Date(from)
  result.setDate(result.getDate() + days)
  return result
}
export const timeLabel = (s: string) =>
  new Date(s).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
export function localInput(iso: string | null) {
  if (!iso) return ''
  const d = new Date(iso)
  return (
    dayKey(d) +
    'T' +
    String(d.getHours()).padStart(2, '0') +
    ':' +
    String(d.getMinutes()).padStart(2, '0')
  )
}
export const groups = [
  'Overdue',
  'Today',
  'Upcoming',
  'Someday',
  'Snoozed',
] as const
export function group(t: Task, now = new Date()) {
  if (t.deleted_at || t.status === 'done') return null
  if (
    t.status === 'snoozed' &&
    t.snoozed_until &&
    Date.parse(t.snoozed_until) > now.getTime()
  )
    return 'Snoozed'
  const due = t.due_at ?? (t.status === 'snoozed' ? t.snoozed_until : null)
  if (!due) return 'Someday'
  const date = dayKey(new Date(due)),
    today = dayKey(now)
  return date < today ? 'Overdue' : date === today ? 'Today' : 'Upcoming'
}
export function inPlanner(t: Task, date = new Date()) {
  const g = group(t, date),
    key = dayKey(date)
  return Boolean(
    g &&
    g !== 'Snoozed' &&
    (g === 'Today' ||
      g === 'Overdue' ||
      t.top_priority_date === key ||
      (t.planned_start && dayKey(new Date(t.planned_start)) === key) ||
      (t.repeat_rule !== 'none' && !t.due_at)),
  )
}
export function nextOccurrence(t: Task, now = new Date()): Task | null {
  if (t.repeat_rule === 'none') return null
  const base = t.due_at ? new Date(t.due_at) : now
  let due: Date,
    repeat = t.repeat_rule
  if (repeat === 'daily' || repeat === 'weekly')
    due = dayOffset(repeat === 'daily' ? 1 : 7, base)
  else {
    const options = RRule.parseString(repeat.toUpperCase())
    if (
      options.count !== undefined &&
      options.count !== null &&
      options.count <= 1
    )
      return null
    const floating = new Date(
      Date.UTC(
        base.getFullYear(),
        base.getMonth(),
        base.getDate(),
        base.getHours(),
        base.getMinutes(),
        base.getSeconds(),
      ),
    )
    // COUNT includes the current occurrence. Carry the remaining count across tasks.
    const end = options.until
    const until = end
      ? new Date(
          Date.UTC(
            end.getFullYear(),
            end.getMonth(),
            end.getDate(),
            end.getHours(),
            end.getMinutes(),
            end.getSeconds(),
          ),
        )
      : null
    const next = new RRule({
      ...options,
      dtstart: floating,
      count: null,
      until,
    }).after(floating)
    if (!next) return null
    due = new Date(
      next.getUTCFullYear(),
      next.getUTCMonth(),
      next.getUTCDate(),
      next.getUTCHours(),
      next.getUTCMinutes(),
      next.getUTCSeconds(),
    )
    if (options.count)
      repeat = repeat.replace(
        /COUNT=\d+/i,
        'COUNT=' + String(options.count - 1),
      )
  }
  const stamp = now.toISOString()
  return {
    ...t,
    id: v5('next occurrence', t.id),
    due_at: due.toISOString(),
    repeat_rule: repeat,
    status: 'todo',
    completed_at: null,
    snoozed_until: null,
    top_priority_date: null,
    planned_start: null,
    planned_end: null,
    created_at: stamp,
    updated_at: stamp,
  }
}
export function completion(t: Task, now = new Date()): Change[] {
  const completed: Change = {
    table: 'tasks',
    row: {
      ...t,
      status: 'done',
      completed_at: now.toISOString(),
      snoozed_until: null,
    },
  }
  const next = nextOccurrence(t, now)
  return next
    ? [completed, { table: 'tasks', row: next, if_absent: true }]
    : [completed]
}
