import { v5 } from 'uuid'
import { dayKey, dayOffset } from './tasks'
import type { Goal, Checkin, Data, Change, Task } from '../data/model'

export function entriesFor(goalId: string, rows: Checkin[]) {
  return rows.filter((row) => row.goal_id === goalId && !row.deleted_at)
}
export function progress(goal: Goal, rows: Checkin[]) {
  const value = entriesFor(goal.id, rows).reduce(
    (sum, row) => sum + row.value,
    0,
  )
  return { value, ratio: value / goal.target_value }
}
export function streak(rows: Checkin[], now = new Date()) {
  const days = new Set(
    rows
      .filter((r) => !r.deleted_at)
      .map((r) => dayKey(new Date(r.checked_at))),
  )
  let cursor = days.has(dayKey(now)) ? now : dayOffset(-1, now),
    count = 0
  while (days.has(dayKey(cursor))) {
    count++
    cursor = dayOffset(-1, cursor)
  }
  return count
}
export function pace(goal: Goal, ratio: number, now = new Date()) {
  if (!goal.target_date) return null
  const start = Date.parse(goal.start_date),
    end = Date.parse(goal.target_date)
  const today = Date.parse(dayKey(now))
  const expected =
    end <= start
      ? Number(today >= end)
      : Math.max(0, Math.min(1, (today - start) / (end - start)))
  const difference = ratio - expected
  return Math.abs(difference) <= 0.05
    ? 'On track'
    : difference > 0
      ? 'Ahead'
      : 'Behind'
}
// Only a threshold crossing or a changed target can complete a reopened goal.
export function thresholds(
  before: Data,
  after: Data,
  goal: Goal,
  at: string,
): Change[] {
  const total = progress(goal, after.goal_checkins).value
  const old = before.goals.find((g) => g.id === goal.id)
  const previous = old ? progress(old, before.goal_checkins).ratio : 0
  const changes: Change[] = []
  for (const m of after.milestones.filter(
    (m) => m.goal_id === goal.id && !m.deleted_at,
  )) {
    const reached = total >= m.target_value
    if (Boolean(m.reached_at) !== reached)
      changes.push({
        table: 'milestones',
        row: { ...m, reached_at: reached ? at : null },
      })
  }
  if (goal.status === 'active' && total >= goal.target_value && previous < 1)
    changes.push({
      table: 'goals',
      row: { ...goal, status: 'completed', completed_at: at },
    })
  if (goal.status === 'completed' && total < goal.target_value)
    changes.push({
      table: 'goals',
      row: { ...goal, status: 'active', completed_at: null },
    })
  return changes
}
export function taskCheckin(task: Task, data: Data, at: string): Change[] {
  const id = v5('Pace task goal check-in', task.id)
  const prior = data.goal_checkins.find((r) => r.id === id)
  const linked = task.goal_id && !task.deleted_at && task.status === 'done'
  if (!linked)
    return prior && !prior.deleted_at
      ? [{ table: 'goal_checkins', row: { ...prior, deleted_at: at } }]
      : []
  if (prior && !prior.deleted_at && prior.goal_id === task.goal_id) return []
  return [
    {
      table: 'goal_checkins',
      row: {
        id,
        user_id: task.user_id,
        goal_id: task.goal_id!,
        task_id: task.id,
        value: 1,
        note: null,
        checked_at: task.completed_at ?? at,
        updated_at: at,
        deleted_at: null,
      },
    },
  ]
}
