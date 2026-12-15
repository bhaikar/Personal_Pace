import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import { empty, fresh, settingsRow, settingsSchema } from '../src/data/model'
import { combine, preference } from '../src/data/preferences'
import { enqueue, visible, read, fullTables } from '../src/data/queue'
import { restoreChanges, exportBackup } from '../src/lib/backup'
const owner = crypto.randomUUID()
it('merges older offline fields without reverting a newer clock setting', () => {
  const newer = settingsRow.parse({
    user_id: owner,
    settings: { hour12: true },
    updated_at: new Date(200).toISOString(),
  })
  const older = settingsRow.parse({
    user_id: owner,
    settings: { hour12: false, fahrenheit: true },
    updated_at: new Date(100).toISOString(),
  })
  expect(combine(newer, older).settings).toMatchObject({
    hour12: true,
    fahrenheit: true,
  })
  expect(settingsSchema.safeParse({ clocks: ['invalid'] }).success).toBe(false)
})
it('persists independent patches, notes and settings through offline reads and backups', async () => {
  await enqueue(owner, [preference(owner, { hour12: true })])
  await enqueue(owner, [
    preference(owner, { clocks: ['Asia/Tokyo'] }),
    {
      table: 'notes',
      row: {
        ...fresh(owner),
        created_at: new Date().toISOString(),
        title: 'Offline',
        content: '',
        pinned: false,
        color: null,
      },
    },
  ])
  const data = visible(await read(owner))
  expect(data.user_settings[0].settings).toMatchObject({
    hour12: true,
    clocks: ['Asia/Tokyo'],
  })
  expect(restoreChanges(exportBackup(data), owner)).toHaveLength(2)
  expect(fullTables).toHaveLength(9)
  expect(restoreChanges(exportBackup(empty()), owner)).toEqual([])
})
