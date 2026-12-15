import { renderToStaticMarkup } from 'react-dom/server'
import { it, expect } from 'vitest'
import { localClock } from '../src/lib/clocks'
import { HomeWeather } from '../src/features/Weather'
it('splits local 12h time into digits, seconds and period', () => {
  expect(localClock(new Date(2026, 11, 16, 16, 3, 9), true, 'en-US')).toEqual({
    time: '04:03',
    seconds: '09',
    period: 'PM',
  })
  expect(localClock(new Date(2026, 11, 16, 0, 3, 9), true, 'en-US').time).toBe(
    '12:03'
  )
})
it('uses padded 24h time without a period', () => {
  expect(localClock(new Date(2026, 11, 16, 16, 3, 9), false, 'en-GB')).toEqual({
    time: '16:03',
    seconds: '09',
    period: '',
  })
})
it.each([null, undefined])(
  'renders the city action without a forecast provider when location is %s',
  (place) => {
    const markup = renderToStaticMarkup(
      <HomeWeather place={place} open={() => {}} />
    )
    expect(markup).toContain('<button')
    expect(markup).toContain('Set a city')
  }
)
