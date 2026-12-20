import { expect, it } from 'vitest'
import { exportBackup } from '../src/lib/backup'
import { empty } from '../src/data/model'
import type { CalendarSource } from '../src/data/calendar'

it('only exports an explicit allowlist of integration metadata', () => {
  const source = {
    id: crypto.randomUUID(),
    name: 'Work',
    enabled: true,
    color: '#123456',
    masked_host: 'private.example/…',
    last_error: null,
    last_synced_at: null,
    updated_at: new Date().toISOString(),
    url: 'secret',
    token: 'secret',
  } satisfies CalendarSource & { url: string; token: string }
  const backup = exportBackup(empty(), [source])
  expect(Object.keys(backup.integrations.calendar[0]).sort()).toEqual([
    'color',
    'enabled',
    'id',
    'last_synced_at',
    'name',
  ])
  expect(JSON.stringify(backup)).not.toMatch(/secret|private.example/)
})
