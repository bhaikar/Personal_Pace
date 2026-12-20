import { CalendarDays, ChevronRight } from 'lucide-react'
import { Button, Card } from '../../app/ui'
import { useCalendar, lastUpdated } from '../../data/calendar'
import { eventStart, eventEnd, upcoming, eventTime } from '../../lib/calendar'
import { dayKey } from '../../lib/tasks'
import { EventTile } from './Calendar'

export function UpNext({ now, open }: { now: Date; open: () => void }) {
  const { sources, events, offline, error } = useCalendar()
  if (!sources.some((s) => s.enabled)) return null
  const next = upcoming(events, now)
  const minutes = next.length
    ? Math.ceil((+eventStart(next[0]) - +now) / 60000)
    : 0
  const busy = events.some(
    (e) => !e.all_day && eventStart(e) <= now && eventEnd(e) > now
  )
  const when = (d: Date) =>
    d.toLocaleDateString([], {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    })
  const first = next.length ? eventStart(next[0]) : null
  const free = first && minutes > 60 && !busy
  return (
    <Card className="tool-stack cal-next">
      <Button className="widget-link" onClick={open}>
        <CalendarDays size={19} />
        Up next
        <ChevronRight size={16} />
      </Button>
      {free && (
        <p>
          Free until {dayKey(first) !== dayKey(now) ? when(first) + ' · ' : ''}
          {first.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
        </p>
      )}
      {next.map((e, index) => {
        const start = eventStart(e)
        const delta =
          minutes < 60
            ? minutes + ' min'
            : minutes < 1440
            ? Math.floor(minutes / 60) + ' hr ' + (minutes % 60) + ' min'
            : Math.floor(minutes / 1440) + ' d'
        const caption =
          (dayKey(start) !== dayKey(now) ? when(start) + ' · ' : '') +
          eventTime(e) +
          (index === 0 ? ' · ' + (minutes ? 'in ' + delta : 'now') : '')
        return <EventTile key={e.id} event={e} caption={caption} />
      })}
      {!next.length && (
        <small>No upcoming events in the synced calendar.</small>
      )}
      <small>
        {offline
          ? 'Offline · '
          : error || sources.some((s) => s.enabled && s.last_error)
          ? 'Refresh failed · '
          : ''}
        {lastUpdated(sources)}
      </small>
    </Card>
  )
}
