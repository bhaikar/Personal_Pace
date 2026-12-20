import assert from 'node:assert/strict'
import { parseCalendar } from './ics.ts'
const parse = (events: string, timezone = '') =>
  parseCalendar(
    ['BEGIN:VCALENDAR', 'VERSION:2.0', timezone, events, 'END:VCALENDAR']
      .filter(Boolean).join('\n').replaceAll('\n', '\r\n'),
    Date.parse('2026-03-08T00:00:00Z'),
  )
const event = (lines: string, id = 'example') =>
  'BEGIN:VEVENT\nUID:' + id + '\n' + lines + '\nEND:VEVENT'
Deno.test('RRULE, EXDATE, IANA DST, moved override and cancelled occurrence', async () => {
  const rows = await parse([
    event(
      'DTSTART;TZID=America/New_York:20260306T090000\nDTEND;TZID=America/New_York:20260306T100000\nRRULE:FREQ=DAILY;COUNT=5\nEXDATE;TZID=America/New_York:20260307T090000\nSUMMARY:Class',
    ),
    event(
      'RECURRENCE-ID;TZID=America/New_York:20260309T090000\nDTSTART;TZID=America/New_York:20260309T110000\nSUMMARY:Moved',
    ),
    event('RECURRENCE-ID:20260310T130000Z\nSTATUS:CANCELLED'),
  ].join('\n'))
  assert.deepEqual(rows.map((r) => r.start_at).sort(), [
    '2026-03-06T14:00:00.000Z',
    '2026-03-08T13:00:00.000Z',
    '2026-03-09T15:00:00.000Z',
  ])
  assert.equal(
    rows.find((r) => r.title === 'Moved')?.occurrence_key,
    String(Date.parse('2026-03-09T13:00Z')),
  )
})
Deno.test('all-day dates, notes, cancelled and outside-window events', async () => {
  const rows = await parse(
    [
      event('DTSTART;VALUE=DATE:20260309\nDESCRIPTION:' + 'x'.repeat(350)),
      event('STATUS:CANCELLED', 'x'),
      event('DTSTART:20251201T000000Z', 'old'),
      event('DTSTART:20260801T000000Z', 'later'),
    ].join('\n'),
  )
  assert.equal(rows.length, 1)
  assert.equal(rows[0].all_day, true)
  assert.equal(rows[0].start_at, '2026-03-09T00:00:00.000Z')
  assert.equal(rows[0].end_at, '2026-03-10T00:00:00.000Z')
  assert.equal(rows[0].notes_snippet.length, 300)
})
Deno.test('floating times respect the calendar timezone and feeds redact links', async () => {
  const rows = await parse(
    event(
      'DTSTART:20260309T090000\nDESCRIPTION:https://example.org/private',
      'https://example.org/private',
    ),
    'X-WR-TIMEZONE:Asia/Kolkata',
  )
  assert.equal(rows[0].start_at, '2026-03-09T03:30:00.000Z')
  assert(!JSON.stringify(rows).includes('private'))
})
Deno.test('embedded VTIMEZONE with a non-IANA name', async () => {
  const rows = await parse(
    event('DTSTART;TZID=PrivateZone:20260309T090000'),
    'BEGIN:VTIMEZONE\nTZID:PrivateZone\nBEGIN:STANDARD\nDTSTART:19700101T000000\nTZOFFSETFROM:+0530\nTZOFFSETTO:+0530\nEND:STANDARD\nEND:VTIMEZONE',
  )
  assert.equal(rows[0].start_at, '2026-03-09T03:30:00.000Z')
})
Deno.test('rejects oversized recurrence instead of replacing cache with partial results', async () => {
  await assert.rejects(
    parse(event('DTSTART:20260309T090000Z\nRRULE:FREQ=MINUTELY')),
    /too_complex/,
  )
})
