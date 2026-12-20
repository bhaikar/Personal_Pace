import { expect, it } from 'vitest'
import { empty, newTask, type Goal } from '../src/data/model'
import { defaults } from '../src/lib/timers'
import { todaysFocus, widgetRoute, widgetSnapshot } from '../src/lib/widgets'
import { dayKey } from '../src/lib/tasks'

const now = new Date(2026, 11, 17, 12)
const at = now.toISOString()
const owner = crypto.randomUUID()
const due = { ...newTask(owner), title: 'Due', due_at: at }
const overdue = {
  ...newTask(owner),
  title: 'Late',
  due_at: new Date(now.getTime() - 86400000).toISOString(),
}
const pinned = {
  ...newTask(owner),
  title: 'Pinned',
  top_priority_date: dayKey(now),
}
const goal: Goal = {
  id: crypto.randomUUID(),
  title: 'Read',
  description: 'secret',
  target_value: 4,
  user_id: owner,
  unit: 'pages',
  color: '#448866',
  start_date: dayKey(now),
  target_date: null,
  status: 'active',
  completed_at: null,
  created_at: at,
  updated_at: at,
  deleted_at: null,
}

it('prefers the first eligible pin over scheduled and overdue work', () => {
  expect(
    todaysFocus(
      [due, overdue, pinned, { ...pinned, id: crypto.randomUUID() }],
      now
    )
  ).toBe(pinned)
})
it('compares due instants and excludes tomorrow, deleted, snoozed and completed tasks', () => {
  expect(todaysFocus([due, overdue], now)).toBe(overdue)
  expect(todaysFocus([due], now)).toBe(due)
  const tomorrow = new Date(now.getTime() + 86400000).toISOString()
  expect(
    todaysFocus(
      [
        { ...pinned, status: 'done' },
        { ...due, deleted_at: at },
        { ...overdue, status: 'snoozed', snoozed_until: tomorrow },
        { ...due, due_at: tomorrow },
        newTask(owner),
      ],
      now
    )
  ).toBeUndefined()
})
it('distinguishes an empty day from all done', () => {
  const data = empty()
  expect(widgetSnapshot(data, now)).toMatchObject({
    task: null,
    left: 0,
    allDone: false,
    focusMinutes: 25,
    theme: 'system',
  })
  data.tasks.push({ ...due, status: 'done', completed_at: at })
  expect(widgetSnapshot(data, now).allDone).toBe(true)
})
it('serializes only display fields from local data and settings', () => {
  const data = empty()
  const id = crypto.randomUUID()
  data.categories.push({
    id,
    user_id: owner,
    name: 'Work',
    color: '#448866',
    updated_at: at,
    deleted_at: null,
  })
  data.tasks.push({ ...due, notes: 'secret', category_id: id })
  data.user_settings.push({
    id: owner,
    user_id: owner,
    updated_at: at,
    settings: {
      pomodoro: { ...defaults, focus: 35 },
      theme: 'dark',
      access_token: 'secret',
      hour12: false,
    },
  })
  data.goals.push(goal)
  data.goal_checkins.push({
    id: crypto.randomUUID(),
    user_id: owner,
    goal_id: goal.id,
    task_id: null,
    value: 1,
    note: 'secret',
    checked_at: at,
    updated_at: at,
    deleted_at: null,
  })
  expect(widgetSnapshot(data, now)).toEqual({
    timestamp: now.getTime(),
    theme: 'dark',
    hasPomodoro: false,
    focusMinutes: 35,
    left: 1,
    allDone: false,
    task: {
      id: due.id,
      title: due.title,
      time: now.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }),
      category: 'Work',
    },
    notes: [],
    goals: [
      {
        id: goal.id,
        name: 'Read',
        target: 4,
        status: 'active',
        completed_at: null,
        percent: 25,
      },
    ],
  })
})
it('keeps a completed jar for exactly one day from completed_at and excludes archived and deleted jars', () => {
  const data = empty()
  data.goals.push(
    { ...goal, status: 'completed', completed_at: at },
    { ...goal, status: 'archived' },
    { ...goal, deleted_at: at }
  )
  expect(
    widgetSnapshot(data, new Date(now.getTime() + 86399999)).goals
  ).toMatchObject([{ completed_at: at }])
  expect(
    widgetSnapshot(data, new Date(now.getTime() + 86400000)).goals
  ).toEqual([])
})
it('resolves links against the restored workspace and rejects stale or malformed targets', () => {
  const data = empty()
  data.tasks.push(due)
  data.goals.push(goal)
  expect(widgetRoute('task/' + due.id, data)).toEqual({
    page: 'Tasks',
    task: due,
  })
  expect(widgetRoute('focus/' + due.id, data, now)).toEqual({
    page: 'Today',
    task: due,
  })
  expect(widgetRoute('goal/' + goal.id, data)).toEqual({
    page: 'Goals',
    goal: goal.id,
  })
  expect(widgetRoute('goals', data).page).toBe('Goals')
  expect(widgetRoute('goal/' + goal.id, empty()).page).toBe('Goals')
  for (const route of ['home', 'focus/missing', 'task/' + due.id + '/extra'])
    expect(widgetRoute(route, data).page).toBe('Home')
})

it('exposes timer presence without leaking a session or restarting one', () => {
  const data = empty()
  data.tasks.push(pinned)
  expect(widgetSnapshot(data, now, true)).toEqual({
    ...widgetSnapshot(data, now),
    hasPomodoro: true,
  })
  expect(widgetRoute('timer', data)).toEqual({ page: 'Today', timer: true })
  expect(widgetRoute('today', data)).toEqual({ page: 'Today', timer: false })
})

it('rechecks the priority and eligibility before starting a widget Pomodoro', () => {
  const data = empty()
  data.tasks.push(due, pinned)
  const route = 'focus/' + pinned.id
  expect(widgetRoute(route, data, now)).toEqual({ page: 'Today', task: pinned })
  expect(widgetRoute('focus/' + due.id, data, now)).not.toHaveProperty('task')
  const tomorrow = new Date(now.getTime() + 86400000)
  expect(widgetRoute(route, data, tomorrow)).not.toHaveProperty('task')
  for (const change of [
    { status: 'done' as const },
    { status: 'snoozed' as const, snoozed_until: tomorrow.toISOString() },
    { deleted_at: at },
  ]) {
    data.tasks = [{ ...pinned, ...change }]
    expect(widgetRoute(route, data, now)).not.toHaveProperty('task')
  }
})
