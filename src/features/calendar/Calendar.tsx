import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react'
import { Button, Card } from '../../app/ui'
import { Dialog } from '../../app/Dialog'
import { useWorkspace } from '../../app/workspace'
import { useCalendar, type CalendarEvent } from '../../data/calendar'
import {
  agenda,
  eventStart,
  eventEnd,
  eventTime,
  eventTask,
  taskEventId,
} from '../../lib/calendar'
import { dayKey, dayOffset } from '../../lib/tasks'
import { CalendarStatus } from '../integrations/Integrations'
import './calendar.css'

export function EventDetails({
  event,
  close,
  linked = false,
}: {
  event: CalendarEvent
  close: () => void
  linked?: boolean
}) {
  const { owner, edit } = useWorkspace()
  const { sources } = useCalendar()
  const s = sources.find((s) => s.id === event.source_id)
  const start = eventStart(event)
  const last = dayOffset(-1, eventEnd(event))
  return (
    <Dialog title="Event details" close={close}>
      <div className="tool-stack cal-details">
        <small className="feed-actions">
          <i className="feed-dot" style={{ backgroundColor: s?.color }} />
          {s?.name} · Read only
        </small>
        <h3>{event.title}</h3>
        <p>
          {start.toLocaleDateString([], { dateStyle: 'full' })}
          {event.all_day && last > start
            ? ' – ' + last.toLocaleDateString()
            : ''}
          <br />
          {eventTime(event)}
          {event.status === 'tentative' ? ' · Tentative' : ''}
        </p>
        {event.location && <p>{event.location}</p>}
        {event.notes_snippet && <p>{event.notes_snippet}</p>}
        {!linked && (
          <Button
            primary
            onClick={() => {
              close()
              edit(eventTask(owner, event))
            }}
          >
            Create task from event
          </Button>
        )}
      </div>
    </Dialog>
  )
}
export function TaskEventLink({ notes }: { notes: string }) {
  const id = taskEventId(notes)
  const calendar = useCalendar()
  const [open, set] = useState(false)
  if (!id) return null
  const event = calendar.events.find((e) => e.id === id)
  if (!event)
    return <small>Calendar event unavailable or outside the sync window.</small>
  return (
    <>
      <Button type="button" onClick={() => set(true)}>
        <CalendarDays size={16} />
        Open calendar event
      </Button>
      {open && <EventDetails event={event} linked close={() => set(false)} />}
    </>
  )
}

export function EventTile({
  event,
  caption,
}: {
  event: CalendarEvent
  caption?: string
}) {
  const [open, set] = useState(false)
  const s = useCalendar().sources.find((s) => s.id === event.source_id)
  return (
    <>
      <Button
        className="cal-event"
        style={{ borderInlineStartColor: s?.color }}
        onClick={() => set(true)}
      >
        <small className="feed-actions">
          <i className="feed-dot" style={{ backgroundColor: s?.color }} />
          {caption ?? eventTime(event)}
        </small>
        <strong>{event.title}</strong>
        <small>
          {s?.name}
          {event.location ? ' · ' + event.location : ''}
        </small>
      </Button>
      {open && <EventDetails event={event} close={() => set(false)} />}
    </>
  )
}

export function Calendar({ settings }: { settings: () => void }) {
  const { events, sources, error } = useCalendar()
  const [date, setDate] = useState(() => new Date())
  const year = date.getFullYear(),
    month = date.getMonth()
  const days = useMemo(() => {
    const start = new Date(year, month, 1)
    const monday = dayOffset(-((start.getDay() + 6) % 7), start)
    return Array.from({ length: 42 }, (_, i) => {
      const d = dayOffset(i, monday)
      return { d, items: agenda(events, d) }
    })
  }, [year, month, events])
  const list = days.find(({ d }) => dayKey(d) === dayKey(date))?.items ?? []
  const today = dayKey()
  return (
    <div className="tool-stack">
      <header className="section-head">
        <h1>Calendar</h1>
        <Button onClick={settings}>
          {sources.length ? 'Manage' : 'Connect calendar'}
        </Button>
      </header>
      <CalendarStatus />
      {error && <p role="alert">{error}</p>}
      {sources.some((s) => s.enabled && s.last_error) && (
        <small>
          Some feeds need attention. Check Integrations for details.
        </small>
      )}
      <div className="cal-layout">
        <Card className="tool-stack">
          <div className="section-head">
            <Button
              className="icon"
              aria-label="Previous month"
              onClick={() => setDate(new Date(year, month - 1, 1))}
            >
              <ChevronLeft size={18} />
            </Button>
            <h2 aria-live="polite">
              {date.toLocaleDateString([], { month: 'long', year: 'numeric' })}
            </h2>
            <Button
              className="icon"
              aria-label="Next month"
              onClick={() => setDate(new Date(year, month + 1, 1))}
            >
              <ChevronRight size={18} />
            </Button>
          </div>
          <div className="cal-month">
            {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => (
              <small key={d}>{d}</small>
            ))}
            {days.map(({ d, items }) => (
              <Button
                key={dayKey(d)}
                onClick={() => setDate(d)}
                aria-label={
                  d.toLocaleDateString([], { dateStyle: 'full' }) +
                  ', ' +
                  items.length +
                  ' events'
                }
                aria-current={dayKey(d) === today ? 'date' : undefined}
                aria-pressed={dayKey(d) === dayKey(date)}
                data-outside={d.getMonth() !== month}
              >
                {d.getDate()}
                <span>
                  {items.slice(0, 3).map((e) => (
                    <i
                      key={e.id}
                      style={{
                        backgroundColor: sources.find(
                          (s) => s.id === e.source_id
                        )?.color,
                      }}
                    />
                  ))}
                </span>
              </Button>
            ))}
          </div>
          <Button onClick={() => setDate(new Date())}>Today</Button>
        </Card>
        <Card className="tool-stack">
          <h2>
            {date.toLocaleDateString([], {
              weekday: 'long',
              month: 'short',
              day: 'numeric',
            })}
          </h2>
          {list.map((e) => (
            <EventTile key={e.id} event={e} />
          ))}
          {!list.length && (
            <p>
              {!sources.length
                ? 'Connect a calendar in Settings to see events.'
                : dayKey(date) < dayKey(dayOffset(-7)) ||
                  dayKey(date) > dayKey(dayOffset(60))
                ? 'Outside the synced date range.'
                : 'No events for this day.'}
            </p>
          )}
        </Card>
      </div>
      <small>
        Read only · Last 7 days and next 60 days. ICS feeds can lag by several
        hours.
      </small>
    </div>
  )
}
