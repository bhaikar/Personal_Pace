import { useEffect, useState } from 'react'
import { useWorkspace } from '../app/workspace'
import { preference } from '../data/preferences'
import { difference, reorder } from '../lib/clocks'
import { Move } from './ToolControls'

const zones = Array.from(
  new Set(['UTC', ...Intl.supportedValuesOf('timeZone'), 'Asia/Kolkata']),
)
export function Clocks({ compact = false }: { compact?: boolean }) {
  const { owner, data, save } = useWorkspace()
  const prefs = data.user_settings[0]?.settings
  const clocks = prefs?.clocks ?? [],
    hour12 = prefs?.hour12 ?? false
  const [query, set] = useState(''),
    [at, tick] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => tick(new Date()), 1000)
    return () => clearInterval(id)
  }, [])
  const matches = zones
    .filter(
      (z) =>
        !clocks.includes(z) &&
        z
          .replaceAll('_', ' ')
          .toLowerCase()
          .includes(query.trim().replaceAll('_', ' ').toLowerCase()),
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
  const date = (timeZone?: string) =>
    at.toLocaleDateString([], {
      timeZone,
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    })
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
      <section className={compact ? '' : 'card'}>
        <small>Local · {date()}</small>
        <div
          style={{
            fontSize: compact ? '1.8rem' : 'clamp(1.8rem,8vw,5.5rem)',
            letterSpacing: '-.04em',
          }}
          className="font-semibold tabular-nums"
        >
          {time()}
        </div>
      </section>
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
          <input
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
