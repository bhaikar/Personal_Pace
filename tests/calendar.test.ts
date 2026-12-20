import { agenda, eventTask, taskEventId, upcoming } from '../src/lib/calendar'
import { expect, it } from 'vitest'
import { exportBackup } from '../src/lib/backup'
import { empty } from '../src/data/model'
import type { CalendarSource } from '../src/data/calendar'

function meeting(start: string, all_day = false) {
  const date = new Date(start)
  return {
    id: crypto.randomUUID(),
    source_id: crypto.randomUUID(),
    title: 'Review',
    start_at: date.toISOString(),
    end_at: new Date(+date + (all_day ? 86400000 : 3600000)).toISOString(),
    all_day,
    location: null,
    notes_snippet: null,
    status: 'confirmed',
  }
}
it('uses local midnight for all-day tasks and exclusive end dates', () => {
  const event = meeting('2026-03-08T00:00Z', true)
  const date = new Date(2026, 2, 8)
  expect(agenda([event], date)).toHaveLength(1)
  expect(agenda([event], new Date(2026, 2, 9))).toHaveLength(0)
  expect(eventTask(crypto.randomUUID(), event).due_at).toBe(date.toISOString())
})
it('creates an editable task with an internal event reference and exact instant', () => {
  const event = meeting('2026-03-08T16:15:00+05:30')
  const task = eventTask(crypto.randomUUID(), event)
  expect(task.title).toBe('Review')
  expect(task.due_at).toBe(event.start_at)
  expect(taskEventId(task.notes)).toBe(event.id)
  expect(task.notes).not.toContain('https')
})
it('selects three upcoming starts and skips past and cancelled events', () => {
  const events = [14, 11, 8, 10, 9, 12].map((h) =>
    meeting('2026-04-03T' + String(h).padStart(2, '0') + ':00Z')
  )
  events[3].status = 'cancelled'
  expect(upcoming(events, new Date('2026-04-03T09:00Z'))).toEqual([
    events[4],
    events[1],
    events[5],
  ])
})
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
