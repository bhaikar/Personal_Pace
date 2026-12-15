import { dayKey, dayOffset } from './tasks'
import type { Goal, Checkin, Data, Change, Task } from '../data/model'

export function entriesFor(goalId: string, rows: Checkin[]) {
  return rows.filter((row) => row.goal_id === goalId && !row.deleted_at)
}
// Add the decimal values sent to Postgres numeric before rounding to a JS
// number. Ten deposits of 0.1 must reach a target of 1 even while offline.
function sumValues(rows: Checkin[]) {
  if (rows.every((row) => Number.isSafeInteger(row.value)))
    return rows.reduce((sum, row) => sum + row.value, 0)
  let sum = 0n,
    scale = 0
  for (const { value } of rows) {
    const [digits, exponent = '0'] = String(value).split('e')
    const [whole, fraction = ''] = digits.split('.')
    const places = fraction.length - Number(exponent)
    if (places > scale) {
      sum *= 10n ** BigInt(places - scale)
      scale = places
    }
    sum += BigInt(whole + fraction) * 10n ** BigInt(scale - places)
  }
  return Number(sum + 'e-' + scale)
}
export function progress(goal: Goal, rows: Checkin[]) {
  const value = sumValues(entriesFor(goal.id, rows))
  return { value, ratio: value / goal.target_value }
}

// Compare visible snapshots, including optimistic changes. UUIDs survive RPC
// replay, while a restored or reassigned task deposit is new to its jar.
export function newDeposits(before: Data, after: Data) {
  const known = new Set(
    before.goals.filter((g) => !g.deleted_at).map((g) => g.id),
  )
  const live = new Map(
    before.goal_checkins
      .filter((r) => !r.deleted_at)
      .map((r) => [r.id, r.goal_id]),
  )
  const added = new Map<string, Checkin[]>()
  for (const row of after.goal_checkins) {
    if (
      row.deleted_at ||
      !known.has(row.goal_id) ||
      live.get(row.id) === row.goal_id
    )
      continue
    const group = added.get(row.goal_id) ?? []
    group.push(row)
    added.set(row.goal_id, group)
  }
  return added
}
const currencies = new Set(
  Intl.supportedValuesOf?.('currency') ?? ['INR', 'USD', 'EUR', 'GBP'],
)
const amount = new Intl.NumberFormat(undefined, { maximumFractionDigits: 20 })

export function goalAmount(value: number, unit: string | null) {
  const label = unit?.trim() ?? ''
  const number = amount.format(value)
  if (/^[A-Za-z]{0,3}\p{Sc}$/u.test(label)) return label + number
  if (currencies.has(label)) {
    const symbol = new Intl.NumberFormat('en', {
      style: 'currency',
      currency: label,
      currencyDisplay: 'narrowSymbol',
    })
      .formatToParts(value)
      .find((p) => p.type === 'currency')?.value
    return (symbol ?? label) + number
  }
  return label ? number + ' ' + label : number
}

export function achievements(old: Data, data: Data) {
  const active = new Set(
    old.goals
      .filter((g) => !g.deleted_at && g.status === 'active')
      .map((g) => g.id),
  )
  const pending = new Set(
    old.milestones
      .filter((m) => !m.deleted_at && !m.reached_at)
      .map((m) => m.id),
  )
  const completed = data.goals.filter(
    (g) => !g.deleted_at && g.status === 'completed' && active.has(g.id),
  )
  const reached = data.milestones.filter(
    (m) => !m.deleted_at && m.reached_at && pending.has(m.id),
  )
  return { completed, reached }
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
export function taskCheckin(task: Task, data: Data, at: string): Extract<Change,{table:'goal_checkins'}>[] {
  const id = task.id
  const prior = data.goal_checkins.find((r) => r.id === id)
  // Match pace_apply's task_id guard even for imported histories.
  if (prior && prior.task_id !== task.id) return []
  if (!task.goal_id || task.deleted_at || task.status !== 'done')
    return prior && !prior.deleted_at
      ? [
          {
            table: 'goal_checkins',
            row: { ...prior, updated_at: at, deleted_at: at },
          },
        ]
      : []
  if (prior && !prior.deleted_at && prior.goal_id === task.goal_id) return []
  return [
    {
      table: 'goal_checkins',
      row: {
        id,
        user_id: task.user_id,
        goal_id: task.goal_id,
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
