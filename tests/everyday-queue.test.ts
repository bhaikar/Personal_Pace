import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import { enqueue, replay, visible, read } from '../src/data/queue'
import { fresh, type Change } from '../src/data/model'
import { preference } from '../src/data/preferences'
import { restoreChanges, exportBackup } from '../src/lib/backup'

it('retains dependent V3 rows on transport failure, restores tombstones and retries once', async () => {
  const owner = crypto.randomUUID(),
    t = new Date().toISOString()
  const list = {
    ...fresh(owner),
    title: 'Packing',
    pinned: true,
    color: null,
    archived: false,
    created_at: t,
  }
  const subject = {
    ...fresh(owner),
    name: 'Science',
    color: null,
    weekly_target_minutes: 120,
    exam_date: null,
    archived: false,
  }
  const batch: Change[] = [
    {
      table: 'notes',
      row: {
        ...fresh(owner),
        title: 'Journal',
        content: '**hello**',
        color: null,
        pinned: true,
        created_at: t,
      },
    },
    { table: 'checklists', row: list },
    {
      table: 'checklist_items',
      row: {
        ...fresh(owner),
        checklist_id: list.id,
        text: 'Hat',
        done: true,
        position: 1.5,
        deleted_at: t,
      },
    },
    { table: 'study_subjects', row: subject },
    {
      table: 'study_sessions',
      row: {
        ...fresh(owner),
        subject_id: subject.id,
        started_at: t,
        duration_seconds: 90,
        source: 'timer',
        note: null,
      },
    },
    preference(owner, { hour12: true }),
  ]
  await enqueue(owner, batch)
  const sent = new Map<string, Change>()
  const push = async (changes: Change[]) => {
    for (const c of changes) sent.set(c.row.id, c)
  }
  await expect(
    replay(owner, {
      push,
      page: async () => {
        throw Error('Interrupted')
      },
    }),
  ).rejects.toThrow('Interrupted')
  expect((await read(owner)).pending).toHaveLength(1)
  const state = await replay(owner, {
    push,
    page: async (table, after) => ({
      changes: after ? [] : [...sent.values()].filter((c) => c.table === table),
      cursor: 1,
    }),
  })
  expect(state.pending).toHaveLength(0)
  expect(sent.size).toBe(6)
  const restored = restoreChanges(exportBackup(visible(state)), owner)
  expect(restored.map((c) => c.table)).toEqual(batch.map((c) => c.table))
  expect(restored[2]).toMatchObject({ row: { position: 1.5, deleted_at: t } })
  expect(() =>
    restoreChanges(exportBackup({ ...visible(state), checklists: [] }), owner),
  ).toThrow('Missing checklist')
  expect(() =>
    restoreChanges(
      exportBackup({ ...visible(state), study_subjects: [] }),
      owner,
    ),
  ).toThrow('Missing study subject')
})
