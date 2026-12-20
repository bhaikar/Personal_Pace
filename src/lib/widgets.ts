import type { Data, Task } from '../data/model'
import { dayKey, group, inPlanner } from './tasks'
import { progress } from './goals'
import { noteCards } from './noteWidget'
import { defaults } from './timers'

export function todaysFocus(tasks: Task[], now: Date) {
  const today = dayKey(now)
  let earliest: Task | undefined
  for (const task of tasks) {
    const bucket = group(task, now)
    if (!bucket || bucket === 'Snoozed') continue
    if (task.top_priority_date === today) return task
    if (
      task.due_at &&
      (bucket === 'Today' || bucket === 'Overdue') &&
      (!earliest?.due_at ||
        Date.parse(task.due_at) < Date.parse(earliest.due_at))
    )
      earliest = task
  }
  return earliest
}

// Explicit allowlist. Never spread workspace rows, auth state or preferences.
export function widgetSnapshot(data: Data, now: Date, hasPomodoro = false) {
  const settings = data.user_settings[0]?.settings
  const task = todaysFocus(data.tasks, now)
  const left = data.tasks.filter((t) => inPlanner(t, now)).length
  const goals = data.goals.filter(
    (g) =>
      !g.deleted_at &&
      (g.status === 'active' ||
        (g.status === 'completed' &&
          g.completed_at &&
          Date.parse(g.completed_at) + 86400000 > now.getTime()))
  )
  return {
    timestamp: now.getTime(),
    theme: settings?.theme ?? 'system',
    hasPomodoro,
    focusMinutes: settings?.pomodoro?.focus ?? defaults.focus,
    left,
    allDone:
      !left &&
      data.tasks.some(
        (t) =>
          !t.deleted_at &&
          t.status === 'done' &&
          t.completed_at &&
          dayKey(new Date(t.completed_at)) === dayKey(now)
      ),
    task: task
      ? {
          id: task.id,
          title: task.title,
          time: task.due_at
            ? new Date(task.due_at).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
                hour12: settings?.hour12 ?? false,
              })
            : null,
          category:
            data.categories.find(
              (c) => !c.deleted_at && c.id === task.category_id
            )?.name ?? null,
        }
      : null,
    notes: noteCards(data),
    goals: goals.map((g) => ({
      id: g.id,
      name: g.title,
      target: g.target_value,
      status: g.status,
      completed_at: g.completed_at,
      percent: Math.min(100, progress(g, data.goal_checkins).ratio * 100),
    })),
  }
}

export function widgetRoute(route: string, data: Data, now = new Date()) {
  if (route === 'today' || route === 'timer')
    return { page: 'Today', timer: route === 'timer' } as const
  if (route === 'notes' || route === 'notes-order')
    return { page: 'Notes', id: '', order: route === 'notes-order' } as const
  if (route === 'goals') return { page: 'Goals' } as const
  const [action, id, ...rest] = route.split('/')
  if (id && !rest.length) {
    if (action === 'note') {
      const card = noteCards(data).find(n => n.id === id)
      return { page: 'Notes', id: card?.id ?? '', order: false } as const
    }
    if (action === 'goal') {
      const goal = data.goals.find(
        (g) => g.id === id && !g.deleted_at && g.status !== 'archived'
      )
      return { page: 'Goals', goal: goal?.id } as const
    }
    const task = data.tasks.find(
      (t) => t.id === id && !t.deleted_at && t.status !== 'done'
    )
    if (task && action === 'task') return { page: 'Tasks', task } as const
    if (task && action === 'focus') {
      if (todaysFocus(data.tasks, now)?.id !== id)
        return { page: 'Today', timer: false } as const
      return { page: 'Today', task } as const
    }
  }
  return { page: 'Home' } as const
}
