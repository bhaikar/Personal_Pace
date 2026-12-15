import { z } from 'zod'
import { locationSchema } from '../data/model'
export type Place = z.infer<typeof locationSchema>
export const cities = z.object({
  results: z
    .array(
      locationSchema.extend({
        admin1: z.string().optional(),
        country: z.string().optional(),
      }),
    )
    .default([]),
})
const numbers = z.array(z.number().nullable())
const series = z.array(z.number())
export const forecastSchema = z
  .object({
    timezone: z.string().refine((timeZone) => {
      try {
        new Intl.DateTimeFormat('en', { timeZone })
        return true
      } catch {
        return false
      }
    }),
    current: z.object({
      time: z.number(),
      temperature_2m: z.number(),
      apparent_temperature: z.number(),
      wind_speed_10m: z.number(),
      weather_code: z.number(),
      is_day: z.number(),
    }),
    hourly: z.object({
      time: series.min(24),
      temperature_2m: numbers,
      precipitation_probability: numbers,
      weather_code: numbers,
    }),
    daily: z.object({
      time: series.min(7),
      temperature_2m_min: numbers,
      temperature_2m_max: numbers,
      weather_code: numbers,
      precipitation_probability_max: numbers,
      sunrise: numbers,
      sunset: numbers,
    }),
  })
  .refine(
    (f) =>
      [f.hourly, f.daily].every((group) =>
        Object.values(group).every((a) => a.length === group.time.length),
      ),
    'Incomplete forecast',
  )
export type Forecast = z.infer<typeof forecastSchema>
export function parseForecast(input: unknown) {
  const f = forecastSchema.parse(input)
  const first = Math.max(
    0,
    f.hourly.time.filter((t) => t <= f.current.time).length - 1,
  )
  const hours = f.hourly.time
    .slice(first, first + 24)
    .map((at, k) => ({
      at,
      temp: f.hourly.temperature_2m[first + k],
      rain: f.hourly.precipitation_probability[first + k],
      code: f.hourly.weather_code[first + k],
    }))
  if (hours.length !== 24) throw Error('Incomplete hourly forecast')
  const days = f.daily.time
    .slice(0, 7)
    .map((at, i) => ({
      at,
      high: f.daily.temperature_2m_max[i],
      low: f.daily.temperature_2m_min[i],
      code: f.daily.weather_code[i],
      rain: f.daily.precipitation_probability_max[i],
    }))
  return { hours, days }
}
export const temp = (n: number | null, f: boolean) =>
  n === null ? '—' : Math.round(f ? n * 1.8 + 32 : n) + '°' + (f ? 'F' : 'C')
export function condition(code: number | null, day = true) {
  if (code === null) return '—'
  if (code === 0) return day ? '☀️ Clear' : '🌙 Clear'
  if (code <= 3) return code === 3 ? '☁️ Overcast' : '⛅ Partly cloudy'
  if (code <= 48) return '🌫️ Fog'
  if (code <= 57) return '🌦️ Drizzle'
  if (code <= 67 || (code >= 80 && code <= 82)) return '🌧️ Rain'
  if (code <= 86) return '🌨️ Snow'
  return '⛈️ Storm'
}
export function forecastUrl(place: Place) {
  const params = new URLSearchParams({
    latitude: String(place.latitude),
    longitude: String(place.longitude),
    timezone: 'auto',
    timeformat: 'unixtime',
    forecast_days: '7',
    current:
      'temperature_2m,apparent_temperature,wind_speed_10m,weather_code,is_day',
    hourly: 'temperature_2m,precipitation_probability,weather_code',
    daily:
      'temperature_2m_max,temperature_2m_min,weather_code,precipitation_probability_max,sunrise,sunset',
  })
  return 'https://api.open-meteo.com/v1/forecast?' + params
}
