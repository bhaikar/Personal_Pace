import { useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { Geolocation } from '@capacitor/geolocation'
import { useWorkspace } from '../app/workspace'
import { isNative } from '../platform'
import { locationSchema } from '../data/model'
import { preference } from '../data/preferences'
import {
  cities,
  condition,
  forecastSchema,
  forecastUrl,
  parseForecast,
  temp,
  type Place,
} from '../lib/weather'

const cache = z.object({ at: z.number(), forecast: forecastSchema })
const ttl = 15 * 60 * 1000
function cached(key: string) {
  try {
    return cache.parse(JSON.parse(localStorage.getItem(key) ?? 'null'))
  } catch {
    return undefined
  }
}
async function get(url: string) {
  const response = await fetch(url, { signal: AbortSignal.timeout(15000) })
  if (!response.ok) throw Error('Weather service unavailable')
  const data: unknown = await response.json()
  return data
}
function ForecastCard({ place, compact }: { place: Place; compact: boolean }) {
  const { owner, data, save } = useWorkspace()
  const key =
    'pace-weather-' + owner + '-' + place.latitude + ',' + place.longitude
  const fahrenheit = data.user_settings[0]?.settings.fahrenheit ?? false
  const first = useRef(cached(key)),
    pull = useRef<number | null>(null)
  const query = useQuery({
    queryKey: ['forecast', key],
    initialData: first.current,
    initialDataUpdatedAt: first.current?.at,
    staleTime: ttl,
    retry: false,
    refetchInterval: (q) =>
      Math.max(
        1000,
        (q.state.data?.at ?? Date.now()) + ttl - Date.now(),
        q.state.errorUpdatedAt + ttl - Date.now(),
      ),
    queryFn: async () => {
      const forecast = forecastSchema.parse(await get(forecastUrl(place)))
      parseForecast(forecast)
      const entry = { forecast, at: Date.now() }
      try {
        localStorage.setItem(key, JSON.stringify(entry))
      } catch {
        /* still show the live response */
      }
      return entry
    },
  })
  const f = query.data?.forecast
  const values = f ? parseForecast(f) : null
  const temperature = (n: number | null) => temp(n, fahrenheit)
  function time(t: number | null, weekday = false) {
    return t === null
      ? '—'
      : new Date(t * 1000).toLocaleString([], {
          timeZone: f?.timezone,
          ...(weekday
            ? { weekday: 'short', day: 'numeric' }
            : { hour: 'numeric', minute: '2-digit' }),
        })
  }
  const refresh = () => {
    if (!query.isFetching) void query.refetch()
  }
  return (
    <div
      className="tool-stack"
      onTouchStart={(e) => {
        pull.current = window.scrollY <= 1 ? e.touches[0].clientY : null
      }}
      onTouchEnd={(e) => {
        if (
          pull.current !== null &&
          e.changedTouches[0].clientY - pull.current > 80
        )
          refresh()
        pull.current = null
      }}
    >
      <div className="tool-row">
        <h3 className="grow">{place.name}</h3>
        <button
          onClick={() =>
            void save([preference(owner, { fahrenheit: !fahrenheit })])
          }
        >
          {fahrenheit ? '°C' : '°F'}
        </button>
        {!compact && (
          <button disabled={query.isFetching} onClick={refresh}>
            Refresh
          </button>
        )}
      </div>
      {query.isFetching && <small>Updating forecast…</small>}
      {(query.isError || query.isPaused) && (
        <p role="status">
          Weather unavailable.{' '}
          {f ? 'Showing saved forecast.' : 'Check your connection and refresh.'}
        </p>
      )}
      {f && values && (
        <>
          <div className="tool-row">
            <strong className="text-3xl">
              {temperature(f.current.temperature_2m)}
            </strong>
            {condition(f.current.weather_code, !!f.current.is_day)}
          </div>
          <p>
            Feels like {temperature(f.current.apparent_temperature)} · Rain{' '}
            {values.hours[0].rain ?? '—'}% · Wind{' '}
            {Math.round(f.current.wind_speed_10m)} km/h
          </p>
          <p>
            Sunrise {time(f.daily.sunrise[0])} · Sunset{' '}
            {time(f.daily.sunset[0])}
          </p>
          <small>
            Last updated {new Date(query.data!.at).toLocaleString()} · Forecast
            times in {f.timezone}
          </small>
          {!compact && (
            <>
              <h2>Next 24 hours</h2>
              <div
                style={{
                  display: 'flex',
                  overflowX: 'auto',
                  gap: 8,
                  paddingBottom: 8,
                }}
              >
                {values.hours.map((h) => (
                  <div
                    key={h.at}
                    style={{
                      minWidth: 135,
                      background: 'var(--pale)',
                      borderRadius: 12,
                      padding: 12,
                    }}
                  >
                    <small>{time(h.at)}</small>
                    <h3>{temperature(h.temp)}</h3>
                    <p>{condition(h.code)}</p>
                    <small>Rain {h.rain ?? '—'}%</small>
                  </div>
                ))}
              </div>
              <h2>7-day forecast</h2>
              {values.days.map((d) => (
                <div key={d.at} className="tool-row tool-item">
                  <strong className="grow">{time(d.at, true)}</strong>
                  <span>
                    {condition(d.code)} · {d.rain ?? '—'}%
                  </span>
                  <span>
                    {temperature(d.low)} / {temperature(d.high)}
                  </span>
                </div>
              ))}
            </>
          )}
        </>
      )}
      <small>
        Weather data by{' '}
        <a
          href="https://open-meteo.com/"
          target="_blank"
          rel="noreferrer"
          className="underline"
        >
          Open-Meteo
        </a>
      </small>
    </div>
  )
}
export function Weather({ compact = false }: { compact?: boolean }) {
  const { owner, data, save } = useWorkspace(),
    place = data.user_settings[0]?.settings.location
  const [name, set] = useState(''),
    [results, show] = useState<Place[]>([]),
    [issue, warn] = useState(''),
    [busy, working] = useState(false)
  async function choose(location: Place | null) {
    await save([preference(owner, { location })])
    set('')
    show([])
    warn('')
  }
  async function search(gps: boolean) {
    working(true)
    warn('')
    show([])
    try {
      if (gps) {
        const position = isNative()
          ? await Geolocation.getCurrentPosition({
              timeout: 12000,
              enableHighAccuracy: false,
            })
          : await new Promise<GeolocationPosition>((resolve, reject) =>
              navigator.geolocation.getCurrentPosition(resolve, reject, {
                timeout: 12000,
              }),
            )
        const round = (n: number) => Math.round(n * 100) / 100
        await choose(
          locationSchema.parse({
            name: 'Current location',
            latitude: round(position.coords.latitude),
            longitude: round(position.coords.longitude),
          }),
        )
      } else {
        const { results } = cities.parse(
          await get(
            'https://geocoding-api.open-meteo.com/v1/search?count=6&name=' +
              encodeURIComponent(name.trim()),
          ),
        )
        show(
          results.map((r) =>
            locationSchema.parse({
              ...r,
              name: [r.name, r.admin1, r.country].filter(Boolean).join(', '),
            }),
          ),
        )
        if (!results.length) warn('No cities found. Try another spelling.')
      }
    } catch {
      warn(
        gps
          ? 'Location unavailable. Allow location in device settings or search by city.'
          : 'City search needs a connection. Please try again.',
      )
    } finally {
      working(false)
    }
  }
  if (compact)
    return place ? (
      <ForecastCard key={JSON.stringify(place)} place={place} compact />
    ) : (
      <p>Choose a city in Weather to see a forecast.</p>
    )
  return (
    <div className="tool-stack">
      <h1>Weather</h1>
      {place && (
        <section className="card">
          <ForecastCard
            key={JSON.stringify(place)}
            place={place}
            compact={false}
          />
        </section>
      )}
      <section className="card tool-stack">
        <h2>{place ? 'Change city' : 'Choose a city'}</h2>
        <form
          className="tool-row"
          onSubmit={(e) => {
            e.preventDefault()
            void search(false)
          }}
        >
          <input
            className="grow"
            type="search"
            required
            minLength={2}
            value={name}
            placeholder="Search for a city"
            onChange={(e) => set(e.target.value)}
          />
          <button disabled={busy} className="primary">
            Search
          </button>
        </form>
        {issue && <p role="alert">{issue}</p>}
        {results.map((r, i) => (
          <button key={i} onClick={() => void choose(r)}>
            {r.name}
          </button>
        ))}
        <small>
          City searches go to Open-Meteo. Using your location saves rounded
          coordinates to your Pace account and shares them with Open-Meteo for
          forecasts.
        </small>
        <button disabled={busy} onClick={() => void search(true)}>
          Use my current location
        </button>
        {place && (
          <button onClick={() => void choose(null)}>Remove location</button>
        )}
      </section>
    </div>
  )
}
