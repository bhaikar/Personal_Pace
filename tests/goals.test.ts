import 'fake-indexeddb/auto'
import { restoreChanges, exportBackup } from '../src/lib/backup'
import { enqueue, replay, visible } from '../src/data/queue'
import { describe, it, expect } from 'vitest'
import {
  empty,
  newTask,
  type Goal,
  type Checkin,
  type Milestone,
} from '../src/data/model'
import {
  achievements,
  goalAmount,
  progress,
  newDeposits,
  streak,
  thresholds,
  taskCheckin,
  pace,
} from '../src/lib/goals'
const at = '2026-06-05T12:00:00.000Z'
const owner = crypto.randomUUID()
const goal: Goal = {
  id: crypto.randomUUID(),
  user_id: owner,
  title: 'Read',
  description: null,
  color: '#448866',
  unit: 'pages',
  target_value: 4,
  start_date: '2026-06-01',
  target_date: '2026-06-09',
  status: 'active',
  completed_at: null,
  created_at: at,
  updated_at: at,
  deleted_at: null,
}
const checkin = (value: number, checked_at = at): Checkin => ({
  id: crypto.randomUUID(),
  user_id: owner,
  goal_id: goal.id,
  task_id: null,
  value,
  note: null,
  checked_at,
  updated_at: at,
  deleted_at: null,
})
const milestone: Milestone = {
  id: crypto.randomUUID(),
  goal_id: goal.id,
  user_id: owner,
  title: 'Halfway',
  target_value: 2,
  reached_at: null,
  updated_at: at,
  deleted_at: null,
}
const initial = { ...empty(), goals: [goal], milestones: [milestone] }
describe('jar goals', () => {
  it('prefixes currency symbols and keeps ordinary units after the amount', () => {
    expect(goalAmount(500, ' ₹ ')).toBe('₹500')
    expect(goalAmount(500, 'USD')).toBe('$500')
    expect(goalAmount(500, '$')).toBe('$500')
    expect(goalAmount(3, 'pages')).toBe('3 pages')
    expect(goalAmount(4, null)).toBe('4')
  })
  it('matches decimal thresholds offline including scientific notation', () => {
    const rows = Array.from({ length: 40 }, () => checkin(0.1))
    expect(progress(goal, rows)).toEqual({ value: 4, ratio: 1 })
    expect(progress(goal, [...rows, checkin(1e-7)]).value).toBe(4.0000001)
    expect(
      thresholds(initial, { ...initial, goal_checkins: rows }, goal, at),
    ).toHaveLength(2)
  })
  it('ignores initial history, edits and tombstones but detects a restored deposit', () => {
    const row = checkin(500)
    const saved = { ...initial, goal_checkins: [row] }
    const removed = { ...initial, goal_checkins: [{ ...row, deleted_at: at }] }
    expect(newDeposits(empty(), saved).size).toBe(0)
    expect(
      newDeposits(saved, {
        ...saved,
        goal_checkins: [{ ...row, note: 'edit' }],
      }).size,
    ).toBe(0)
    expect(newDeposits(saved, removed).size).toBe(0)
    expect(newDeposits(removed, saved).get(goal.id)).toEqual([row])
  })
  it('drops once across offline replay, remote additions and repeated pulls', async () => {
    const user_id = crypto.randomUUID()
    const g = { ...goal, user_id }
    const first = visible(await enqueue(user_id, [{ table: 'goals', row: g }]))
    const local = visible(
      await enqueue(user_id, [
        { table: 'goal_checkins', row: { ...checkin(1), user_id } },
      ]),
    )
    const remote = { ...checkin(2), user_id }
    expect(newDeposits(first, local).get(g.id)).toHaveLength(1)
    const pull = () =>
      replay(user_id, {
        push: async () => {},
        page: async (table, cursor) => ({
          cursor: cursor + 1,
          changes: cursor
            ? []
            : table === 'goals'
              ? [{ table, row: g }]
              : table === 'goal_checkins'
                ? [...local.goal_checkins, remote].map((row) => ({
                    table,
                    row,
                  }))
                : [],
        }),
      })
    const synced = visible(await pull())
    expect(newDeposits(local, synced).get(g.id)).toEqual([remote])
    expect(newDeposits(synced, visible(await pull())).size).toBe(0)
  })
  it('derives progress from live check-ins belonging to one goal', () => {
    expect(
      progress(goal, [
        checkin(1),
        checkin(0.5),
        { ...checkin(2), deleted_at: at },
        { ...checkin(10), goal_id: crypto.randomUUID() },
      ]),
    ).toEqual({ value: 1.5, ratio: 0.375 })
  })
  it('reaches a milestone and completes once, then reverses on removal', () => {
    const full = { ...initial, goal_checkins: [checkin(4)] }
    expect(thresholds(initial, full, goal, at).map((c) => c.table)).toEqual([
      'milestones',
      'goals',
    ])
    const completed = {
      ...goal,
      status: 'completed' as const,
      completed_at: at,
    }
    const saved = {
      ...full,
      goals: [completed],
      milestones: [{ ...milestone, reached_at: at }],
    }
    expect(achievements(initial, saved)).toEqual({
      completed: saved.goals,
      reached: saved.milestones,
    })
    expect(achievements(saved, structuredClone(saved))).toEqual({
      completed: [],
      reached: [],
    })
    expect(thresholds(saved, saved, completed, at)).toEqual([])
    const changes = thresholds(
      saved,
      { ...saved, goal_checkins: [] },
      completed,
      at,
    )
    expect(changes[0].row).toMatchObject({ reached_at: null })
    expect(changes[1].row).toMatchObject({
      status: 'active',
      completed_at: null,
    })
    expect(thresholds(saved, { ...saved, goals: [goal] }, goal, at)).toEqual([])
  })
  it('counts distinct consecutive local days and allows today to be empty', () => {
    const rows = [3, 4, 4, 1].map((day) =>
      checkin(1, new Date(2026, 5, day, 12).toISOString()),
    )
    expect(streak(rows, new Date(2026, 5, 5, 12))).toBe(2)
    expect(streak(rows, new Date(2026, 5, 6, 12))).toBe(0)
  })
  it('compares fractional progress with elapsed calendar days', () => {
    expect(pace(goal, 0.5, new Date(2026, 5, 5))).toBe('On track')
    expect(pace(goal, 0.25, new Date(2026, 5, 5))).toBe('Behind')
    expect(pace(goal, 0.75, new Date(2026, 5, 5))).toBe('Ahead')
  })
  it('reuses one ID across completion, undo, redo and devices', () => {
    const task = {
      ...newTask(owner),
      goal_id: goal.id,
      status: 'done' as const,
      completed_at: at,
    }
    const [linked] = taskCheckin(task, initial, at)
    if (linked.table !== 'goal_checkins') throw Error('Expected check-in')
    expect(taskCheckin(task, initial, at)[0].row.id).toBe(linked.row.id)
    const saved = { ...initial, goal_checkins: [linked.row] }
    expect(taskCheckin(task, saved, at)).toEqual([])
    expect(
      taskCheckin({ ...task, status: 'todo' }, saved, at)[0].row.deleted_at,
    ).toBe(at)
    expect(
      taskCheckin(
        task,
        { ...saved, goal_checkins: [{ ...linked.row, deleted_at: at }] },
        at,
      )[0].row,
    ).toMatchObject({ id: linked.row.id, deleted_at: null })
  })
})

it('moves the same linked coin between goals and removes it once on undo', async () => {
  const user_id = crypto.randomUUID()
  const a = { ...goal, user_id, target_value: 1 }
  const b = { ...a, id: crypto.randomUUID(), title: 'Second' }
  const task = {
    ...newTask(user_id),
    title: 'Linked',
    goal_id: a.id,
    status: 'done' as const,
    completed_at: at,
  }
  const first = visible(
    await enqueue(user_id, [
      { table: 'goals', row: a },
      { table: 'goals', row: b },
      { table: 'tasks', row: task },
    ]),
  )
  const moved = { ...task, goal_id: b.id }
  const second = visible(
    await enqueue(user_id, [{ table: 'tasks', row: moved }]),
  )
  expect(second.goal_checkins).toHaveLength(1)
  expect(second.goal_checkins[0]).toMatchObject({
    id: task.id,
    task_id: task.id,
    goal_id: b.id,
    value: 1,
  })
  expect(newDeposits(first, second).get(b.id)).toHaveLength(1)
  expect(second.goals.map((g) => g.status)).toEqual(['active', 'completed'])
  const undone = visible(
    await enqueue(user_id, [
      { table: 'tasks', row: { ...moved, status: 'todo', completed_at: null } },
    ]),
  )
  expect(undone.goal_checkins[0].deleted_at).toBe(undone.tasks[0].updated_at)
  expect(undone.goal_checkins[0].updated_at).toBe(undone.tasks[0].updated_at)
  expect(undone.goals.map((g) => g.status)).toEqual(['active', 'active'])
  expect(
    taskCheckin(
      task,
      { ...initial, goal_checkins: [{ ...checkin(1), id: task.id }] },
      at,
    ),
  ).toEqual([])
})

it('projects offline completion and undo without queuing derived state', async () => {
  const owner = crypto.randomUUID(),
    g = { ...goal, user_id: owner },
    m = { ...milestone, user_id: owner }
  const c = { ...checkin(4), user_id: owner }
  await enqueue(owner, [
    { table: 'goals', row: g },
    { table: 'milestones', row: m },
  ])
  const done = await enqueue(owner, [{ table: 'goal_checkins', row: c }])
  expect(done.pending.at(-1)?.changes).toHaveLength(1)
  expect(visible(done).goals[0].status).toBe('completed')
  expect(visible(done).milestones[0].reached_at).toBeTruthy()
  const undo = await enqueue(owner, [
    { table: 'goal_checkins', row: { ...c, deleted_at: at } },
  ])
  expect(visible(undo).goals[0].status).toBe('active')
  expect(visible(undo).milestones[0].reached_at).toBeNull()
})

it('shows the linked check-in offline while queuing only the task transition', async () => {
  const owner = crypto.randomUUID(),
    g = { ...goal, user_id: owner },
    task = { ...newTask(owner), title: 'Read', goal_id: g.id }
  await enqueue(owner, [
    { table: 'goals', row: g },
    { table: 'tasks', row: task },
  ])
  const done = { ...task, status: 'done' as const, completed_at: at }
  const snapshot = await enqueue(owner, [{ table: 'tasks', row: done }])
  const linked = visible(snapshot).goal_checkins[0]
  expect(linked).toMatchObject({ id: task.id, task_id: task.id, value: 1 })
  expect(snapshot.pending.at(-1)?.changes).toHaveLength(1)
  await enqueue(owner, [
    { table: 'goal_checkins', row: { ...linked, deleted_at: at } },
  ])
  const renamed = await enqueue(owner, [
    { table: 'tasks', row: { ...done, title: 'Renamed' } },
  ])
  expect(visible(renamed).goal_checkins[0].deleted_at).toBeTruthy()
  await enqueue(owner, [{ table: 'tasks', row: task }])
  const redone = visible(await enqueue(owner, [{ table: 'tasks', row: done }]))
  expect(redone.goal_checkins).toHaveLength(1)
  expect(redone.goal_checkins[0].deleted_at).toBeNull()
})

it('restores all jar records, including a manually removed task check-in', async () => {
  const task = {
    ...newTask(owner),
    title: 'Read',
    goal_id: goal.id,
    status: 'done' as const,
    completed_at: at,
  }
  const row = { ...checkin(1), id: task.id, task_id: task.id, deleted_at: at }
  const backup = exportBackup({
    ...initial,
    tasks: [task],
    goal_checkins: [row],
  })
  const changes = restoreChanges(JSON.parse(JSON.stringify(backup)), owner)
  const snapshot = await enqueue(owner, changes)
  const restored = visible(snapshot)
  expect(restored.goals[0].id).toBe(goal.id)
  expect(restored.milestones[0].id).toBe(milestone.id)
  expect(restored.goal_checkins[0]).toMatchObject({
    id: task.id,
    deleted_at: at,
  })
  expect(Date.parse(restored.goal_checkins[0].updated_at)).toBeGreaterThan(
    Date.parse(restored.tasks[0].updated_at),
  )
})
it('reads a pre-goals JSON backup', () => {
  const originalTask = newTask(owner)
  const legacy = { ...originalTask, title: 'Old task', goal_id: undefined }
  const changes = restoreChanges(
    {
      app: 'Pace',
      version: 1,
      exported_at: at,
      data: { tasks: [legacy], categories: [], focus_sessions: [] },
    },
    owner,
  )
  expect(changes[0].row).toMatchObject({ title: 'Old task', goal_id: null })
})
