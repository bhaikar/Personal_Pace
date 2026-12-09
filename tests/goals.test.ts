import 'fake-indexeddb/auto'
import { restoreChanges, exportBackup } from '../src/lib/backup'
import { enqueue, visible } from '../src/data/queue'
import { describe, it, expect } from 'vitest'
import {
  empty,
  newTask,
  type Goal,
  type Checkin,
  type Milestone,
} from '../src/data/model'
import {
  progress,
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
