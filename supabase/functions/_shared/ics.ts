import ICAL from 'npm:ical.js@2.2.1'
import { Temporal } from 'npm:@js-temporal/polyfill@0.5.1'
import { Failure } from './security.ts'
type Time = InstanceType<typeof ICAL.Time>
type Component = InstanceType<typeof ICAL.Component>
const day = 86400000
function instant(t: Time, zone?: string) {
  if (t.isDate) return Date.UTC(t.year, t.month - 1, t.day)
  if (t.zone !== ICAL.Timezone.localTimezone) return t.toUnixTime() * 1000
  if (!zone) {
    return Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute, t.second)
  }
  return Temporal.ZonedDateTime.from({
    timeZone: zone,
    year: t.year,
    month: t.month,
    day: t.day,
    hour: t.hour,
    minute: t.minute,
    second: t.second,
  }).epochMilliseconds
}
const value = (c: Component, key: string) =>
  String(c.getFirstPropertyValue(key) ?? '')
const zone = (c: Component, key: string) =>
  String(c.getFirstProperty(key)?.getParameter('tzid') ?? '')
const clean = (text: string, size: number) =>
  Array.from(
    text.replace(/\0/g, '').replace(/(?:https?|webcal):\/\/\S+/gi, '[link]')
      .trim(),
  ).slice(0, size).join('')
const invalid = () => new Failure('invalid_link')
function expand(text: string, now: number) {
  const calendar = new ICAL.Component(ICAL.parse(text))
  if (calendar.name !== 'vcalendar' || !calendar.hasProperty('version')) {
    throw invalid()
  }
  const min = now - 7 * day, max = now + 60 * day
  const groups = new Map<string, Component[]>()
  const rows = new Map<
    string,
    {
      uid: string
      occurrence_key: string
      title: string
      start_at: string
      end_at: string
      all_day: boolean
      location: string
      notes_snippet: string
      status: string
    }
  >()
  for (const c of calendar.getAllSubcomponents('vevent')) {
    const uid = value(c, 'uid')
    if (!uid || uid.length > 512 || uid.includes('\0')) throw invalid()
    const list = groups.get(uid) ?? []
    list.push(c)
    groups.set(uid, list)
  }
  let budget = 75000
  for (const [uid, components] of groups) {
    const base = components.find((c) => !c.hasProperty('recurrence-id'))
    const status = (c: Component) => value(c, 'status').toLowerCase()
    if (base && status(base) === 'cancelled') continue
    const tz = (base ? zone(base, 'dtstart') : '') ||
      value(calendar, 'x-wr-timezone')
    const keys = new Set<number>()
    const durations = new Map<Component, number>()
    const add = (c: Component, t: Time, key: number) => {
      const local = zone(c, 'dtstart') || tz
      const start = c === base ? key : instant(t, local)
      let duration = durations.get(c)
      if (duration === undefined) {
        const event = new ICAL.Event(c, { exceptions: [] })
        duration = instant(event.endDate, zone(c, 'dtend') || local) -
          instant(event.startDate, local)
        durations.set(c, duration)
      }
      const end = start + duration
      if (!Number.isFinite(end) || duration < 0) throw invalid()
      if (start >= max || end < min) return
      const field = (name: string) =>
        value(c, name) || (base ? value(base, name) : '')
      rows.set(JSON.stringify([uid, key]), {
        uid,
        occurrence_key: String(key),
        title: clean(field('summary'), 240) || 'Untitled event',
        start_at: new Date(start).toISOString(),
        end_at: new Date(end).toISOString(),
        all_day: t.isDate,
        location: clean(field('location'), 300),
        notes_snippet: clean(field('description'), 300),
        status: status(c) === 'tentative' ? 'tentative' : 'confirmed',
      })
      if (rows.size > 2000) throw new Failure('too_complex')
    }
    // Handle detached exceptions separately: publishers may EXDATE the original
    // slot as well, or move an instance across the window boundary.
    for (const c of components) {
      if (!c.hasProperty('recurrence-id')) continue
      const key = instant(
        c.getFirstPropertyValue('recurrence-id') as Time,
        zone(c, 'recurrence-id') || tz,
      )
      keys.add(key)
      if (status(c) !== 'cancelled') {
        add(c, new ICAL.Event(c, { exceptions: [] }).startDate, key)
      }
    }
    if (!base) continue
    const event = new ICAL.Event(base, { exceptions: [] })
    const iterator = event.iterator()
    for (let t = iterator.next(); t; t = iterator.next()) {
      if (--budget < 0) throw new Failure('too_complex')
      const start = instant(t, tz)
      if (start >= max) break
      if (!keys.has(start)) add(base, t, start)
    }
  }
  return [...rows.values()]
}
export async function parseCalendar(text: string, now = Date.now()) {
  try {
    const rows = expand(text, now)
    // Use opaque UID fingerprints. Some providers use URLs as UIDs.
    const ids = new Map<string, string>()
    for (const row of rows) {
      if (!ids.has(row.uid)) {
        const bytes = await crypto.subtle.digest(
          'SHA-256',
          new TextEncoder().encode(row.uid),
        )
        ids.set(
          row.uid,
          Array.from(
            new Uint8Array(bytes),
            (x) => x.toString(16).padStart(2, '0'),
          ).join(''),
        )
      }
      row.uid = ids.get(row.uid)!
    }
    return rows
  } catch (e) {
    throw e instanceof Failure ? e : invalid()
  }
}
