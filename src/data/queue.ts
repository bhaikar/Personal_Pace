import { combine } from './preferences'
import { taskCheckin, thresholds } from '../lib/goals'
import { openDB, type DBSchema } from 'idb'
import {
  changeSchema,
  empty,
  type Change,
  type Data,
  type Table,
} from './model'

export const fullTables = [
  'notes',
  'checklists',
  'checklist_items',
  'study_subjects',
  'study_sessions',
  'user_settings',
  'goals',
  'goal_checkins',
  'milestones',
] as const
export const tables: Table[] = [
  'categories',
  'tasks',
  'focus_sessions',
  ...fullTables,
]
export type Cursors = Record<Table, number>
export interface Entry {
  id: string
  changes: Change[]
}
export interface Snapshot {
  confirmed: Data
  pending: Entry[]
  cursors: Cursors
  revision: number
}
interface CacheDB extends DBSchema {
  workspaces: { key: string; value: Snapshot }
}
const database = () =>
  openDB<CacheDB>('pace-cache', 1, {
    upgrade(db) {
      db.createObjectStore('workspaces')
    },
  })
const blank = (): Snapshot => ({
  confirmed: empty(),
  pending: [],
  cursors: {
    notes: 0,
    checklists: 0,
    checklist_items: 0,
    study_subjects: 0,
    study_sessions: 0,
    user_settings: 0,
    goals: 0,
    goal_checkins: 0,
    milestones: 0,
    tasks: 0,
    categories: 0,
    focus_sessions: 0,
  },
  revision: 0,
})
function upgrade(snapshot?: Snapshot): Snapshot {
  if (!snapshot) return blank()
  return {
    ...snapshot,
    confirmed: { ...empty(), ...snapshot.confirmed },
    cursors: { ...blank().cursors, ...snapshot.cursors },
  }
}
export async function read(owner: string) {
  const db = await database()
  try {
    return upgrade(await db.get('workspaces', owner))
  } finally {
    db.close()
  }
}
async function transact(owner: string, edit: (state: Snapshot) => void) {
  const db = await database()
  try {
    const tx = db.transaction('workspaces', 'readwrite')
    const state = upgrade(await tx.store.get(owner))
    edit(state)
    state.revision++
    await tx.store.put(state, owner)
    await tx.done
    return state
  } finally {
    db.close()
  }
}
function merged<T extends { id: string; updated_at: string }>(
  rows: T[],
  incoming: T[],
) {
  if (!incoming.length) return rows
  const map = new Map(rows.map((r) => [r.id, r]))
  for (const row of incoming) {
    const other = map.get(row.id)
    if (!other || Date.parse(row.updated_at) >= Date.parse(other.updated_at))
      map.set(row.id, row)
  }
  return [...map.values()]
}
export function merge(data: Data, changes: Change[]): Data {
  return {
    notes: merged(
      data.notes,
      changes.flatMap((c) => (c.table === 'notes' ? [c.row] : [])),
    ),
    checklists: merged(
      data.checklists,
      changes.flatMap((c) => (c.table === 'checklists' ? [c.row] : [])),
    ),
    checklist_items: merged(
      data.checklist_items,
      changes.flatMap((c) => (c.table === 'checklist_items' ? [c.row] : [])),
    ),
    study_subjects: merged(
      data.study_subjects,
      changes.flatMap((c) => (c.table === 'study_subjects' ? [c.row] : [])),
    ),
    study_sessions: merged(
      data.study_sessions,
      changes.flatMap((c) => (c.table === 'study_sessions' ? [c.row] : [])),
    ),
    user_settings: changes.reduce(
      (rows, c) =>
        c.table === 'user_settings' ? [combine(rows[0], c.row)] : rows,
      data.user_settings,
    ),
    goals: merged(
      data.goals,
      changes.flatMap((c) => (c.table === 'goals' ? [c.row] : [])),
    ),
    goal_checkins: merged(
      data.goal_checkins,
      changes.flatMap((c) => (c.table === 'goal_checkins' ? [c.row] : [])),
    ),
    milestones: merged(
      data.milestones,
      changes.flatMap((c) => (c.table === 'milestones' ? [c.row] : [])),
    ),
    categories: merged(
      data.categories,
      changes.flatMap((c) => (c.table === 'categories' ? [c.row] : [])),
    ),
    tasks: merged(
      data.tasks,
      changes.flatMap((c) => (c.table === 'tasks' ? [c.row] : [])),
    ),
    focus_sessions: merged(
      data.focus_sessions,
      changes.flatMap((c) => (c.table === 'focus_sessions' ? [c.row] : [])),
    ),
  }
}
export function visible(state: Snapshot) {
  let data = state.confirmed
  for (const entry of state.pending) {
    const applicable = entry.changes.filter(
      (c) =>
        c.table !== 'tasks' ||
        !c.if_absent ||
        !data.tasks.some((t) => t.id === c.row.id),
    )
    const before = data
    data = merge(data, applicable)
    const at = applicable.at(-1)?.row.updated_at
    if (at) {
      for (const change of applicable) {
        if (change.table !== 'tasks') continue
        const task = data.tasks.find((t) => t.id === change.row.id)
        const old = before.tasks.find((t) => t.id === change.row.id)
        if (
          !task ||
          (old?.status === task.status &&
            old.goal_id === task.goal_id &&
            old.deleted_at === task.deleted_at)
        )
          continue
        // A backup may supply the explicit history record, including a user deletion.
        if (
          applicable.some(
            (c) => c.table === 'goal_checkins' && c.row.id === task.id,
          )
        )
          continue
        data = merge(data, taskCheckin(task, data, task.updated_at))
      }
      const transitions = data.goals
        .filter((g) => !g.deleted_at)
        .flatMap((goal) => thresholds(before, data, goal, at))
      data = merge(data, transitions)
    }
  }
  return data
}
export async function enqueue(
  owner: string,
  mutations: Change[],
  now = Date.now(),
) {
  const validated = mutations.map((c) => changeSchema.parse(c))
  if (validated.some((c) => c.row.user_id !== owner))
    throw new Error('The backup or edit belongs to another account.')
  return transact(owner, (state) => {
    const data = visible(state)
    const taskStamps = new Map<string, number>()
    const changes = validated.map((c) => {
      const prior = data[c.table].find((r) => r.id === c.row.id)
      // Restoring a completed task creates its automatic row inside the RPC.
      // Give the following backup record precedence, including a saved tombstone.
      const generatedAt =
        c.table === 'goal_checkins' ? taskStamps.get(c.row.id) : undefined
      const stamp = Math.max(
        now,
        prior ? Date.parse(prior.updated_at) + 1 : 0,
        generatedAt === undefined ? 0 : generatedAt + 1,
      )
      if (c.table === 'tasks') taskStamps.set(c.row.id, stamp)
      if (c.table === 'user_settings') delete c.row.settings._stamps
      return changeSchema.parse({
        ...c,
        row: { ...c.row, updated_at: new Date(stamp).toISOString() },
      })
    })
    state.pending.push({ id: crypto.randomUUID(), changes })
  })
}

export interface Delta {
  changes: Change[]
  cursor: number
}
export interface Transport {
  push: (changes: Change[]) => Promise<void>
  page: (table: Table, after: number) => Promise<Delta>
}
export async function replay(owner: string, transport: Transport) {
  const before = await read(owner)
  for (const entry of before.pending) await transport.push(entry.changes)
  const updates: Change[] = [],
    cursors = { ...before.cursors }
  for (const table of tables) {
    if (fullTables.some((t) => t === table)) cursors[table] = 0
    for (;;) {
      const delta = await transport.page(table, cursors[table])
      if (!delta.changes.length) break
      if (delta.cursor <= cursors[table])
        throw new Error('Invalid sync cursor.')
      if (
        delta.changes.some((c) => c.table !== table || c.row.user_id !== owner)
      )
        throw new Error('Invalid sync response.')
      updates.push(...delta.changes)
      cursors[table] = delta.cursor
    }
  }
  const sent = new Set(before.pending.map((e) => e.id))
  return transact(owner, (state) => {
    state.confirmed = merge(state.confirmed, updates)
    state.pending = state.pending.filter((e) => !sent.has(e.id))
    for (const table of tables)
      state.cursors[table] = Math.max(state.cursors[table], cursors[table])
  })
}
