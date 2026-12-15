import { Input, Button } from '../app/ui'
import { useEffect, useState } from 'react'
import { useWorkspace } from '../app/workspace'
import { preference } from '../data/preferences'
import { difference, reorder, localClock, clockDate } from '../lib/clocks'
import { Move } from './ToolControls'

const zones = Array.from(
  new Set(['UTC', ...Intl.supportedValuesOf('timeZone'), 'Asia/Kolkata'])
)
function useClock() {
  const [at, tick] = useState(() => new Date())
  useEffect(() => {
    const update = () => tick(new Date())
    const id = window.setInterval(update, 1000)
    document.addEventListener('visibilitychange', update)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', update)
    }
  }, [])
  return at
}
export function LocalClock({ open }: { open: () => void }) {
  const { data } = useWorkspace()
  const at = useClock()
  const { time, seconds, period } = localClock(
    at,
    data.user_settings[0]?.settings.hour12 ?? false
  )
  return (
    <Button className="card" onClick={open} title="Clocks">
      <span className="clock-face">
        {time}
        <small>
          :{seconds}
          {period && ' ' + period}
        </small>
      </span>
      <small>{clockDate(at)}</small>
    </Button>
  )
}
export function Clocks({ compact = false }: { compact?: boolean }) {
  const { owner, data, save } = useWorkspace()
  const prefs = data.user_settings[0]?.settings
  const clocks = prefs?.clocks ?? [],
    hour12 = prefs?.hour12 ?? false
  const [query, set] = useState('')
  const at = useClock()
  const matches = zones
    .filter(
      (z) =>
        !clocks.includes(z) &&
        z
          .replaceAll('_', ' ')
          .toLowerCase()
          .includes(query.trim().replaceAll('_', ' ').toLowerCase())
    )
    .slice(0, 8)
  const change = (clocks: string[]) =>
    void save([preference(owner, { clocks })])
  const time = (timeZone?: string) =>
    at.toLocaleTimeString([], {
      timeZone,
      hour12,
      hour: '2-digit',
      minute: '2-digit',
      second: timeZone ? undefined : '2-digit',
    })
  const date = (zone?: string) => clockDate(at, zone)
  return (
    <div className="tool-stack">
      {!compact && (
        <header className="section-head">
          <h1>Clocks</h1>
          <button
            onClick={() => void save([preference(owner, { hour12: !hour12 })])}
          >
            Use {hour12 ? '24' : '12'}h
          </button>
        </header>
      )}
      {!compact && (
        <section className="card">
          <small>Local · {date()}</small>
          <div className="clock-digits">{time()}</div>
        </section>
      )}
      {compact && !clocks.length && (
        <small>Pin a world clock to see it here.</small>
      )}
      {clocks.map((zone, i) => (
        <div className="tool-row tool-item" key={zone}>
          <div className="grow">
            <h3>{zone.replaceAll('_', ' ')}</h3>
            <small>
              {date(zone)} · {difference(at, zone)}
            </small>
          </div>
          <strong className="tabular-nums">{time(zone)}</strong>
          {!compact && (
            <div className="tool-row">
              <Move
                index={i}
                count={clocks.length}
                move={(to) => change(reorder(clocks, i, to))}
              />
              <button
                aria-label={'Remove ' + zone}
                onClick={() => change(clocks.filter((z) => z !== zone))}
              >
                ×
              </button>
            </div>
          )}
        </div>
      ))}
      {!compact && (
        <section className="card tool-stack">
          <h2>Pin a world clock</h2>
          <Input
            aria-label="Search city or time zone"
            type="search"
            placeholder="Search city or time zone"
            value={query}
            onChange={(e) => set(e.target.value)}
          />
          <div className="tool-row">
            {matches.map((z) => (
              <button
                key={z}
                onClick={() => {
                  change([...clocks, z])
                  set('')
                }}
              >
                + {z.replaceAll('_', ' ')}
              </button>
            ))}
            {!matches.length && 'No matching time zones.'}
          </div>
        </section>
      )}
    </div>
  )
}
