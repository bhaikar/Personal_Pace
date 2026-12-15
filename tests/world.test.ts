import { it, expect } from 'vitest'
import { difference } from '../src/lib/clocks'
import { parseForecast, temp } from '../src/lib/weather'
it('calculates offsets across DST and fractional time zones', () => {
  const before = new Date('2026-03-08T06:59Z'),
    after = new Date('2026-03-08T07:00Z')
  expect(difference(before, 'America/New_York', 'UTC')).toBe('−5h')
  expect(difference(after, 'America/New_York', 'UTC')).toBe('−4h')
  expect(difference(after, 'Asia/Kolkata', 'UTC')).toBe('+5h 30m')
})
it('aligns Open-Meteo fields to the current hour and rejects incomplete responses', () => {
  const h = Array.from({ length: 48 }, (_, i) => 3600 * i),
    d = h.slice(0, 7)
  const forecast = {
    timezone: 'UTC',
    current: {
      time: 7500,
      temperature_2m: 0,
      apparent_temperature: -2,
      wind_speed_10m: 5,
      weather_code: 0,
      is_day: 1,
    },
    hourly: {
      time: h,
      temperature_2m: h,
      precipitation_probability: h,
      weather_code: h,
    },
    daily: {
      time: d,
      temperature_2m_min: d,
      temperature_2m_max: d,
      sunrise: d,
      sunset: d,
      precipitation_probability_max: d,
      weather_code: d,
    },
  }
  const { days, hours } = parseForecast(forecast)
  expect(hours).toHaveLength(24)
  expect(hours[0].at).toBe(7200)
  expect(days).toHaveLength(7)
  expect(temp(0, true)).toBe('32°F')
  expect(() =>
    parseForecast({ ...forecast, hourly: { ...forecast.hourly, time: [] } }),
  ).toThrow()
})
