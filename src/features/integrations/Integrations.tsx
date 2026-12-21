import { useState } from 'react'
import { isNative } from '../../platform'
import { MusicSettings } from '../music/Music'
import { CalendarDays, RefreshCw } from 'lucide-react'
import { z } from 'zod'
import { Card, Button, Input } from '../../app/ui'
import { Dialog } from '../../app/Dialog'
import { itemColors } from '../../app/itemColors'
import {
  useCalendar,
  calendarMessage,
  lastUpdated,
  sourceFields,
  type CalendarSource,
} from '../../data/calendar'
import './integrations.css'

export function CalendarStatus() {
  const { sources, offline, busy, run } = useCalendar()
  return (
    <div className="feed-actions">
      <small>
        {offline ? 'Offline · ' : ''}
        {lastUpdated(sources)}
      </small>
      <Button disabled={busy || offline} onClick={() => void run()}>
        <RefreshCw size={16} />
        {busy ? 'Refreshing…' : 'Refresh'}
      </Button>
    </div>
  )
}

function SourceForm({
  source,
  close,
}: {
  source?: CalendarSource
  close: () => void
}) {
  const { run, error, busy, offline } = useCalendar()
  const [issue, setIssue] = useState('')
  return (
    <Dialog title={source ? 'Edit calendar' : 'Connect calendar'} close={close}>
      <form
        className="tool-stack"
        autoComplete="off"
        onSubmit={async (e) => {
          e.preventDefault()
          const values = new FormData(e.currentTarget)
          const fields = sourceFields.safeParse(Object.fromEntries(values))
          if (!fields.success) {
            setIssue('Enter a name without a link and choose a color.')
            return
          }
          setIssue('')
          if (source) {
            if (
              await run({
                action: 'sync',
                body: { id: source.id, patch: fields.data },
              })
            )
              close()
            return
          }
          const link = z
            .string()
            .trim()
            .max(8192)
            .regex(/^(https|webcal):\/\/\S+$/i)
            .safeParse(values.get('url'))
          if (!link.success) {
            setIssue('Paste a private HTTPS or webcal link.')
            return
          }
          if (
            await run({
              action: 'add',
              body: { ...fields.data, url: link.data },
            })
          )
            close()
        }}
      >
        <label>
          Name
          <Input
            required
            name="name"
            maxLength={80}
            defaultValue={source?.name}
            placeholder="Work or personal"
            data-initial-focus
          />
        </label>
        <label>
          Source color
          <Input
            type="color"
            name="color"
            defaultValue={source?.color ?? itemColors.category}
          />
        </label>
        {!source && (
          <>
            <label>
              Private ICS link
              <Input
                required
                type="password"
                inputMode="url"
                autoComplete="off"
                spellCheck={false}
                name="url"
                maxLength={8192}
                placeholder="https:// or webcal://"
              />
            </label>
            <small>
              Treat this link like a password. Pace encrypts it on the server.
              Only the host is shown after connection.
            </small>
          </>
        )}
        {(issue || error) && <p role="alert">{issue || error}</p>}
        <Button className="primary" type="submit" disabled={busy || offline}>
          {busy ? 'Saving…' : source ? 'Save' : 'Connect'}
        </Button>
      </form>
    </Dialog>
  )
}
export function Integrations() {
  const { sources, run, error, busy, offline } = useCalendar()
  const [form, setForm] = useState<CalendarSource | 'new' | null>(null)
  const [remove, setRemove] = useState<CalendarSource | 'all' | null>(null)
  const state =
    error || sources.some((s) => s.enabled && s.last_error)
      ? 'Error'
      : sources.length
      ? 'Connected'
      : 'Not connected'
  return (
    <section className="tool-stack">
      <h2>Integrations</h2>
      <Card className="tool-stack">
        <header className="section-head">
          <h3 className="feed-actions">
            <CalendarDays size={18} />
            Calendar
          </h3>
          <small>{state}</small>
        </header>
        <CalendarStatus />
        {error && <p role="alert">{error}</p>}
        {sources.map((s) => (
          <div className="feed-source" key={s.id}>
            <div className="feed-actions">
              <i className="feed-dot" style={{ backgroundColor: s.color }} />
              <strong>{s.name}</strong>
              <label className="feed-actions">
                <input
                  type="checkbox"
                  checked={s.enabled}
                  disabled={offline || busy}
                  onChange={() =>
                    void run({
                      action: 'sync',
                      body: { id: s.id, patch: { enabled: !s.enabled } },
                    })
                  }
                />
                Enabled
              </label>
            </div>
            <small>
              {s.masked_host} · {lastUpdated([s])}
            </small>
            {s.last_error && (
              <p role="alert">{calendarMessage(s.last_error)}</p>
            )}
            <div className="feed-actions">
              <Button disabled={busy || offline} onClick={() => setForm(s)}>
                Edit
              </Button>
              <Button disabled={busy || offline} onClick={() => setRemove(s)}>
                Disconnect
              </Button>
            </div>
          </div>
        ))}
        <div className="feed-actions">
          <Button
            className="primary"
            disabled={offline || busy}
            onClick={() => setForm('new')}
          >
            {sources.length ? 'Connect another' : 'Connect'}
          </Button>
          {sources.length > 1 && (
            <Button disabled={busy || offline} onClick={() => setRemove('all')}>
              Disconnect all
            </Button>
          )}
        </div>
        <small>
          Read-only ICS feeds can lag. Google may take hours to publish changes.
        </small>
      </Card>
      {isNative() && <MusicSettings />}
      {form && (
        <SourceForm
          source={form === 'new' ? undefined : form}
          close={() => setForm(null)}
        />
      )}
      {remove && (
        <Dialog title="Disconnect calendar?" close={() => setRemove(null)}>
          <div className="tool-stack">
            <p>
              Remove {remove === 'all' ? 'all calendars' : remove.name} from
              Pace? This deletes the stored link and cached events. Your
              original calendar and tasks stay intact.
            </p>
            {error && <p role="alert">{error}</p>}
            <div className="feed-actions">
              <Button onClick={() => setRemove(null)}>Cancel</Button>
              <Button
                disabled={busy || offline}
                onClick={async () => {
                  if (
                    await run({
                      action: 'remove',
                      body:
                        remove === 'all' ? { all: true } : { id: remove.id },
                    })
                  )
                    setRemove(null)
                }}
              >
                Disconnect
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </section>
  )
}
