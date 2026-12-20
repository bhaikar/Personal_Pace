import type { CalendarEvent } from '../data/calendar'
import { newTask } from '../data/model'
import { dayKey, dayOffset, timeLabel } from './tasks'

export function eventStart(event: CalendarEvent) {
  return event.all_day
    ? new Date(event.start_at.slice(0, 10) + 'T00:00:00')
    : new Date(event.start_at)
}
export function eventEnd(event: CalendarEvent) {
  return event.all_day
    ? new Date(event.end_at.slice(0, 10) + 'T00:00:00')
    : new Date(event.end_at)
}
export function agenda(events: CalendarEvent[], date: Date) {
  const midnight = new Date(date)
  midnight.setHours(0, 0, 0, 0)
  const until = dayOffset(1, midnight)
  return events
    .filter((event) => {
      const start = eventStart(event)
      return (
        event.status !== 'cancelled' &&
        start < until &&
        (start >= midnight || eventEnd(event) > midnight)
      )
    })
    .sort(
      (a, b) =>
        Number(b.all_day) - Number(a.all_day) || +eventStart(a) - +eventStart(b)
    )
}
export function eventTime(event: CalendarEvent) {
  if (event.all_day) return 'All day'
  return (
    timeLabel(event.start_at) +
    ' – ' +
    (dayKey(eventStart(event)) === dayKey(eventEnd(event))
      ? ''
      : eventEnd(event).toLocaleDateString() + ' ') +
    timeLabel(event.end_at)
  )
}
export function eventTask(owner: string, event: CalendarEvent) {
  return {
    ...newTask(owner),
    title: event.title,
    due_at: eventStart(event).toISOString(),
    notes: 'Pace event: ' + event.id,
  }
}
export function taskEventId(notes: string) {
  return notes.match(/^Pace event: ([a-f0-9-]{36})$/im)?.[1]
}
export function upcoming(events: CalendarEvent[], now: Date) {
  return events
    .filter((e) => e.status !== 'cancelled' && eventStart(e) >= now)
    .sort((a, b) => +eventStart(a) - +eventStart(b))
    .slice(0, 3)
}
